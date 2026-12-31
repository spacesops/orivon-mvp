// Names written with an `@` in the real shell, with a fixture resolver that declares `writtenWith` and answers from a table, and a server on this computer that knows
// each name only as it is written: a request whose `Host` is anything else has its connection closed. What is proven of `alice@place`:
//   (1) typed in the address bar, it opens from that server over plain http, and the bar shows it as typed, with its path;
//   (2) a form is posted to the server with its body, and the absolute redirect the server makes to another written name opens that name;
//   (3) the bar marks it Not secure, and its site sheet names the integration that answered and says nothing checked the connection;
//   (4) a name the resolver holds nothing for opens a page that says so, and nothing is asked of the server;
//   (5) the names of a space are sites of their own: one's cookie is not sent to the other.
//
//   node scripts/build/build-e2e.mjs && node scripts/run/run-headless.mjs npx vitest run --config test/vitest.e2e.config.ts test/integrations/e2e-names-written-with-at.test.ts
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { ElectronApplication, Page } from 'playwright'
import { afterAll, expect, it } from 'vitest'
import { assertNoElectronSurvivors, closeElectron, profileDirOf } from '../support/launch-electron.mjs'
import { activeTabInfo, evaluateRetrying, findChrome, findViewShowing, waitFor, waitForTab } from '../support/smoke-helpers.mjs'
import { clickAddressBarRetrying, waitForAddressBarStable } from '../support/e2e-helpers.js'
import { launchShell, QA_TEST_TIMEOUT_MS } from '../support/qa-helpers.js'
import { withDeclaredTree } from '../web3/first-visit-support.js'
import { web2ResolverFiles } from '../apps/integrations/web2-resolver/site.mjs'
import { listFixtureSite, recordedOutcome, writeListing } from './preinstalled-support.js'
import type { Listing } from './preinstalled-support.js'

const RESOLVER = 'Written names'
const PACKET = 'atnames'
const SITE = 'written-names.eth'
const OPENS_WITHIN_MS = 60_000

interface Asked { readonly host: string, readonly method: string, readonly path: string, readonly body: string, readonly cookie: string | undefined }

/** The server of `alice@place` and `sub.bob@place`: it answers a request for one of them by name and closes the connection of any other. */
async function startNamedServer (): Promise<{ readonly port: number, readonly asked: Asked[], readonly close: () => Promise<void> }> {
  const asked: Asked[] = []
  const page = (title: string, body: string): string => `<!doctype html><meta charset="utf-8"><title>${title}</title><body>${body}</body>`
  const answer = (req: IncomingMessage, res: ServerResponse, body: string): void => {
    const host = req.headers.host ?? ''
    asked.push({ host, method: req.method ?? '', path: req.url ?? '', body, cookie: req.headers.cookie })
    const html = { 'content-type': 'text/html; charset=utf-8' }
    if (host === 'alice@place') {
      if (req.method === 'POST') res.writeHead(303, { location: 'http://sub.bob@place/landed?from=form' }).end()
      else if (req.url === '/about') res.writeHead(200, html).end(page('alice about', 'about'))
      else res.writeHead(200, { ...html, 'set-cookie': 'who=alice; Path=/' }).end(page('alice home', '<a id="about" href="/about">about</a><form method="post" action="/send"><input name="word" value="hello"><button id="send">send</button></form>'))
    } else if (host === 'sub.bob@place') res.writeHead(200, html).end(page('bob landed', 'landed'))
    else req.socket.destroy()
  }
  const server: Server = createServer((req, res) => {
    let body = ''
    req.on('data', (chunk: Buffer) => { body += chunk.toString() })
    req.on('end', () => { answer(req, res, body) })
  })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  return { port: (server.address() as AddressInfo).port, asked, close: async () => { server.closeAllConnections(); await new Promise<void>((resolve) => { server.close(() => { resolve() }) }) } }
}

let app: ElectronApplication | undefined
let listing: Listing | undefined
let server: Awaited<ReturnType<typeof startNamedServer>> | undefined

afterAll(async () => {
  if (app !== undefined) await closeElectron(app)
  await server?.close()
  listing?.dispose()
  expect(await assertNoElectronSurvivors()).toEqual([])
})

/** The text of the site sheet the toolbar's shield opens, once it says how the name was answered. */
async function siteSheetText (running: ElectronApplication, chrome: Page): Promise<string> {
  const popupOf = (): Page | undefined => running.windows().find((window) => window.url().includes('/site-info/') && !window.isClosed())
  await chrome.click('#web3-score-btn')
  let text = ''
  await waitFor(async () => {
    text = (await popupOf()?.evaluate(() => document.body.innerText).catch(() => '') ?? '').replace(/\s+/g, ' ')
    return text.includes('address of its server')
  }, 15_000)
  await chrome.click('#web3-score-btn')
  await waitFor(() => popupOf() === undefined, 8_000)
  return text
}

it('[app:names-written-with-an-at-sign-open] a name written with an @ opens from the server its resolver names, asked for by that name, and is shown as it is written', async () => {
  server = await startNamedServer()
  const { asked } = server
  const table = { 'alice--place.atnames': '127.0.0.1', 'sub.bob--place.atnames': '127.0.0.1' }
  const files = await withDeclaredTree(web2ResolverFiles({ appId: `orivon.${PACKET}`, title: RESOLVER, namespaces: ['.atnames'], addresses: table, writtenWith: '@' })) as Record<string, string>
  // The one package of the launch, in place of the build's own: one resolver's names open this way at a time, and a package may bring one.
  listing = writeListing([], [await listFixtureSite(SITE, ['web2names'], files, { kind: 'owner', owner: `0x${'a1'.repeat(20)}` }, PACKET)])
  const launched = await launchShell({ env: { ...listing.env, ORIVON_TEST_NAME_FRONT_LOOPBACK: '1', ORIVON_TEST_NAME_FRONT_LOOPBACK_PORT: String(server.port) } })
  app = launched.app
  const running = app
  const { chrome } = launched
  const outcome = (): string | undefined => recordedOutcome(profileDirOf(running) ?? '', `https://${SITE}`)
  await waitFor(() => /^(installed|present)$/.test(outcome() ?? ''), 60_000)
  expect(outcome()).toMatch(/^(installed|present)$/)
  await waitForAddressBarStable(chrome)
  const opens = async (title: string, address: string): Promise<void> => {
    const shown = await waitForTab(chrome, { title, address }, OPENS_WITHIN_MS)
    expect(shown.ok, `${JSON.stringify(shown.info)} ${JSON.stringify(asked)}`).toBe(true)
  }

  await clickAddressBarRetrying(chrome, 'alice@place')
  await opens('alice home', 'alice@place')
  const home = findViewShowing(running, chrome, 'http://alice--place.atnames/')
  expect(home, 'the tab is at the host the name stands for').toBeDefined()
  expect(await evaluateRetrying(home!, () => location.origin)).toBe('http://alice--place.atnames')

  const sheet = await siteSheetText(running, chrome)
  expect(sheet).toContain(`answered with the address of its server by ${RESOLVER}`)
  expect(sheet).toContain('over plain http, which nothing checks')
  expect(sheet).not.toMatch(/certificate/i)
  expect(await chrome.locator('.address-mark.insecure .address-mark-label').textContent()).toBe('Not secure')
  expect(await chrome.locator('.address-host').allTextContents()).toEqual(['alice@place'])

  await home!.click('#about')
  await opens('alice about', 'alice@place/about')
  await clickAddressBarRetrying(chrome, 'alice@place')
  await opens('alice home', 'alice@place')

  await findViewShowing(running, chrome, 'http://alice--place.atnames/')!.click('#send')
  await opens('bob landed', 'sub.bob@place/landed?from=form')
  expect(asked.filter((each) => each.method === 'POST')).toEqual([expect.objectContaining({ host: 'alice@place', path: '/send', body: 'word=hello' })])
  expect(asked.find((each) => each.host === 'alice@place' && each.path === '/about')?.cookie).toBe('who=alice')
  expect(asked.filter((each) => each.host === 'sub.bob@place').map((each) => each.cookie)).not.toContain('who=alice')

  const before = asked.length
  await clickAddressBarRetrying(chrome, 'nobody@place')
  const refused = await waitForTab(chrome, { title: 'Nothing here' }, OPENS_WITHIN_MS)
  expect(refused.ok, JSON.stringify(refused.info)).toBe(true)
  expect((await activeTabInfo(chrome)).address).toBe('nobody@place')
  expect(asked.length).toBe(before)
  expect([...new Set(asked.map((each) => each.host))].sort()).toEqual(['alice@place', 'sub.bob@place'])
}, QA_TEST_TIMEOUT_MS * 3)
