// A Spaces name on the real network, opt-in (ORIVON_SPACES_LIVE=1; CI never sets it): the package's hidden page starts the real verifier, asks the four real relays, and
// `retro@space` opens from the server its owner's record names, which answers nothing to a request for any other host. Needs the e2e build first and the network.
//
//   node scripts/build/build-e2e.mjs && ORIVON_SPACES_LIVE=1 node scripts/run/run-headless.mjs npx vitest run --config test/vitest.e2e.config.ts src/packages/spaces/e2e/e2e-spaces-live.test.ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ElectronApplication, Page } from 'playwright'
import { assertNoElectronSurvivors, launchElectron, mainOutput } from '../../../../test/support/launch-electron.mjs'
import { activeTabInfo, findChrome, waitFor, waitForTab } from '../../../../test/support/smoke-helpers.mjs'
import { APP_CLOSE_RACE_MS, clickAddressBarRetrying, closeElectronApp, shellWindowCount, waitForAddressBarStable } from '../../../../test/support/e2e-helpers.js'

const LIVE = process.env['ORIVON_SPACES_LIVE'] === '1'
const NAME = 'retro@space'
const TITLE = 'Retro Space — Atomic Age Adventures'
/** A name of a real space that nobody was issued. */
const UNISSUED = 'nobody-holds-this-orivon-check@space'
const OPENS_WITHIN_MS = 60_000

describe.skipIf(!LIVE)('Spaces names on the real network', () => {
  let app: ElectronApplication | undefined
  let chrome: Page

  beforeAll(async () => {
    app = await launchElectron({ appPath: '.', env: { ORIVON_TEST_PROVIDER_ANSWERS: 'off' } })
    const running = app
    expect(await waitFor(async () => await shellWindowCount(running) === 2)).toBe(true)
    chrome = findChrome(running)
    await waitForAddressBarStable(chrome)
  }, 120_000)

  afterAll(async () => {
    if (app !== undefined) {
      console.log(`[spaces live]\n${mainOutput(app).split('\n').filter((line) => /spaces|name front|integration/i.test(line)).slice(-40).join('\n')}`)
      await closeElectronApp(app, APP_CLOSE_RACE_MS)
    }
    expect(await assertNoElectronSurvivors()).toEqual([])
  })

  it('opens a name at the server its record names, under the name that was typed', async () => {
    const typedAt = Date.now()
    await clickAddressBarRetrying(chrome, NAME)
    const opened = await waitForTab(chrome, { title: TITLE }, OPENS_WITHIN_MS)
    console.log(`[spaces live] ${NAME}: ${JSON.stringify(await activeTabInfo(chrome))} after ${String(Date.now() - typedAt)} ms`)
    expect(opened.ok, JSON.stringify(opened.info)).toBe(true)
    expect((await activeTabInfo(chrome)).address).toBe(NAME)
  }, OPENS_WITHIN_MS + 30_000)

  it('shows no website for a name nobody holds', async () => {
    await clickAddressBarRetrying(chrome, UNISSUED)
    const refused = await waitForTab(chrome, { title: 'Nothing here' }, OPENS_WITHIN_MS)
    expect(refused.ok, JSON.stringify(refused.info)).toBe(true)
  }, OPENS_WITHIN_MS + 30_000)
})
