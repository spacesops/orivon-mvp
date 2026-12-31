// The Spaces package in the real shell with a stand-in for its four relays, which gives back what the real ones answered (`relay-answers.json`, from `scripts/data/record-spaces-relays.mjs`):
// the hidden page starts the real verifier from the package's own file, checks the relays' signatures against the pinned keys and reads the recorded proof, so a space the
// proof does not hold opens "Nothing here"; a name asked for while the relays are down opens the page that says it cannot be checked. A name that opens a website needs
// the real server and is `e2e-spaces-live.test.ts`.
//
//   node scripts/build/build-e2e.mjs && node scripts/run/run-headless.mjs npx vitest run --config test/vitest.e2e.config.ts src/packages/spaces/e2e/e2e-spaces-names.test.ts
import { readFileSync } from 'node:fs'
import { createServer } from 'node:https'
import type { Server } from 'node:https'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import type { ElectronApplication } from 'playwright'
import { readInstalledEntries } from '../../../main/integrations/registry-store.js'
import { assertNoElectronSurvivors, closeElectron, profileDirOf } from '../../../../test/support/launch-electron.mjs'
import { activeTabInfo, waitFor, waitForTab } from '../../../../test/support/smoke-helpers.mjs'
import { clickAddressBarRetrying, waitForAddressBarStable } from '../../../../test/support/e2e-helpers.js'
import { serverIdentity } from '../../../../test/support/integration-servers.js'
import type { ServerIdentity } from '../../../../test/support/integration-servers.js'
import { launchShell, QA_TEST_TIMEOUT_MS } from '../../../../test/support/qa-helpers.js'
import { SPACES_RELAY_HOSTS } from '../integration/declaration.js'

interface Recorded { readonly status: number, readonly headers: Record<string, string>, readonly body: string }
const { name: VACANT, answers } = JSON.parse(readFileSync(join(import.meta.dirname, 'relay-answers.json'), 'utf8')) as { name: string, answers: Record<string, Recorded> }
const ROW = 'https://spaces.orivon.eth#spaces'
const OPENS_WITHIN_MS = 60_000

/** The four relays at one port, told apart by the name they are asked under. The unsigned answers are the same from each, so any relay gives the one recorded from another. */
async function startRelays (identity: ServerIdentity) {
  const asked: string[] = []
  const state = { down: false }
  const byPath = new Map(Object.entries(answers).map(([key, answer]) => [key.replace(/^GET https:\/\/[^/]+/u, 'GET '), answer]))
  const server: Server = createServer({ cert: identity.cert, key: identity.key }, (request, response) => {
    const { method = '', url = '', headers: { host = '' } } = request
    asked.push(`${method} ${host}${url}`)
    const answer = state.down ? undefined : byPath.get(method === 'HEAD' ? `HEAD https://${host}${url}` : `${method} ${url}`)
    if (answer === undefined) response.writeHead(state.down ? 503 : 404, { 'access-control-allow-origin': '*' }).end()
    else response.writeHead(answer.status, { ...answer.headers, 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' }).end(Buffer.from(answer.body, 'base64'))
  })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  const port = (server.address() as AddressInfo).port
  return { asked, state, servers: Object.fromEntries(SPACES_RELAY_HOSTS.map((host) => [`${host}:443`, port])), close: () => { server.closeAllConnections(); server.close() } }
}

let app: ElectronApplication | undefined
let identity: ServerIdentity | undefined
let relays: Awaited<ReturnType<typeof startRelays>> | undefined

afterAll(async () => {
  if (app !== undefined) await closeElectron(app)
  relays?.close()
  identity?.close()
  expect(await assertNoElectronSurvivors()).toEqual([])
})

it('[app:names-written-with-an-at-sign-open] the package checks what the relays answer and shows no website for a space nobody holds, nor for a name while the relays are down', async () => {
  identity = serverIdentity(SPACES_RELAY_HOSTS)
  relays = await startRelays(identity)
  const { asked, state, servers } = relays
  const launched = await launchShell({ env: identity.env(servers) })
  app = launched.app
  const { chrome } = launched
  const rows = (): string[] => readInstalledEntries(profileDirOf(launched.app) ?? '').filter((entry) => entry.type === 'name-resolution' && entry.key === '.spaces').map((entry) => entry.id)
  expect(await waitFor(() => rows().includes(ROW), OPENS_WITHIN_MS), JSON.stringify(rows())).toBe(true)
  await waitForAddressBarStable(chrome)

  await clickAddressBarRetrying(chrome, VACANT)
  const vacant = await waitForTab(chrome, { title: 'Nothing here' }, OPENS_WITHIN_MS)
  expect(vacant.ok, `${JSON.stringify(vacant.info)} ${JSON.stringify(asked)}`).toBe(true)
  expect((await activeTabInfo(chrome)).address).toBe(VACANT)
  // Every pinned relay was asked for its signed roots, and none for more relays.
  for (const host of SPACES_RELAY_HOSTS) expect(asked).toContain(`HEAD ${host}/anchors`)
  expect(asked.some((each) => each.includes('/query?q='))).toBe(true)
  expect(asked.filter((each) => each.includes('/peers'))).toEqual([])

  state.down = true
  await clickAddressBarRetrying(chrome, 'alice@bitcoin')
  const unchecked = await waitForTab(chrome, { title: 'Cannot check this name right now' }, OPENS_WITHIN_MS)
  expect(unchecked.ok, `${JSON.stringify(unchecked.info)} ${JSON.stringify(asked)}`).toBe(true)
}, QA_TEST_TIMEOUT_MS * 3)
