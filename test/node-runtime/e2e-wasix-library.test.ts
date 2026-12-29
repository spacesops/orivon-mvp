// Programs whose output on Linux was recorded, run in Orivon's tabs on any system: each must print the same and end with the same status.
// WASIX_LIBRARY names a folder with tests.json (a list of LibraryTest) and the files it names (pack-tests.py writes it); WASIX_LIBRARY_ONLY, a comma list,
// keeps the tests whose name holds one of its parts; WASIX_LIBRARY_REPORT is a file that takes a JSON line a test; WASIX_LIBRARY_TABS is how many tabs work (3).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ElectronApplication, Page } from 'playwright'
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assertNoElectronSurvivors, launchElectron } from '../support/launch-electron.mjs'
import { findChrome, waitFor } from '../support/smoke-helpers.mjs'
import { clickAddressBarRetrying, closeElectronApp } from '../support/e2e-helpers.js'
import { answerAccepting } from '../support/question-support.js'
import { newTab, viewShowing } from '../app-behaviours/tab-tunnel-support.js'
import { bundleForApp } from './pinned-app.js'
import type { Manifest } from '../../src/contracts/index.js'

interface LibraryTest { readonly name: string, readonly wasm: string, readonly libs: readonly string[], readonly args: readonly string[], readonly env: Readonly<Record<string, string>>, readonly seconds: number, readonly expected: string }
interface Result { readonly stdout: string, readonly stderr: string, readonly ms: number, readonly error?: string }

// The archive beside this file, unpacked once: tar of Windows 10 and later and of macOS reads xz.
const ARCHIVE = fileURLToPath(new URL('./wasix-library.tar.xz', import.meta.url))
function unpacked (): string | undefined {
  if (process.env['WASIX_LIBRARY'] !== undefined) return process.env['WASIX_LIBRARY']
  if (!existsSync(ARCHIVE)) return undefined
  const folder = mkdtempSync(join(tmpdir(), 'wasix-library-'))
  execFileSync(process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar', ['-xf', ARCHIVE, '-C', folder])
  return join(folder, 'library')
}
const FOLDER = unpacked()
const ONLY = process.env['WASIX_LIBRARY_ONLY']?.split(',')
const REPORT = process.env['WASIX_LIBRARY_REPORT'] ?? (process.env['CI'] === undefined ? undefined : 'cross-os/wasix-library.jsonl')
const TABS = Number(process.env['WASIX_LIBRARY_TABS'] ?? '3')
const PORTS = '1024-65535'
const PROGRAMS = fileURLToPath(new URL('../../node_modules/orivon-shim/src/shim/wasix/programs/', import.meta.url))
const all = FOLDER === undefined ? [] : JSON.parse(readFileSync(join(FOLDER, 'tests.json'), 'utf8')) as LibraryTest[]
const tests = all.filter((test) => ONLY === undefined || ONLY.some((part) => test.name.includes(part)))

describe.skipIf(tests.length === 0)('programs with recorded answers, in tabs', () => {
  let app: ElectronApplication
  const servers: Server[] = []
  const free: Page[] = []
  const waiting: Array<(view: Page) => void> = []
  const give = (view: Page): void => { const next = waiting.shift(); if (next === undefined) free.push(view); else next(view) }
  const take = async (): Promise<Page> => free.shift() ?? await new Promise<Page>((resolve) => { waiting.push(resolve) })

  beforeAll(async () => {
    app = await launchElectron({ appPath: '.', env: { ORIVON_DEV_ORIGINS: '0' }, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] })
    const chrome = findChrome(app) as unknown as Page
    await waitFor(async () => app.windows().length >= 2, 30_000)
    const script = await bundleForApp(fileURLToPath(new URL('./wasix-library-page.ts', import.meta.url)))
    const known = new Set(tests.flatMap((test) => [test.wasm, ...test.libs]))
    const views: Page[] = []
    for (let tab = 1; tab <= TABS; tab++) {
      const manifest: Manifest = {
        orivonApiVersion: 0,
        id: `app.orivon.wasix-library-${String(tab)}`,
        name: `library ${String(tab)}`,
        version: '1.0.0',
        entry: 'index.html',
        assets: ['app.js'],
        crossOriginIsolated: true,
        capabilities: { fs: { quotaBytes: 4 * 1024 ** 3 }, net: { concurrentSockets: 1024, tcp: { connect: ['*:*'], listen: { local: [PORTS] } }, udp: { bind: { local: [PORTS] }, send: ['*:*'] } } }
      }
      const page = `<!doctype html><html><head><title>library ${String(tab)}</title><link rel="orivon-manifest" href="/.well-known/orivon.json"><script src="/app.js"></script></head><body></body></html>`
      const server = createServer((request, response) => {
        const path = decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname)
        const send = (type: string, bytes: Uint8Array): void => { response.writeHead(200, { 'content-type': type, 'content-length': String(bytes.length), 'cache-control': 'no-store', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }).end(bytes) }
        if (path === '/' || path === '/index.html') send('text/html', Buffer.from(page))
        else if (path === '/app.js') send('text/javascript', script)
        else if (path === '/.well-known/orivon.json') send('application/json', Buffer.from(JSON.stringify(manifest)))
        else if (path.startsWith('/orivon-programs/') && readdirSync(PROGRAMS).includes(path.slice(17))) send('application/octet-stream', readFileSync(join(PROGRAMS, path.slice(17))))
        else if (known.has(path.slice(1))) send(path.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream', readFileSync(join(FOLDER as string, path.slice(1))))
        else response.writeHead(404).end()
      })
      servers.push(server)
      await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
      const origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`
      if (tab > 1) await newTab(chrome)
      await clickAddressBarRetrying(chrome as never, `${origin}/`)
      await answerAccepting(app, 40_000)
      const view = await viewShowing(app, chrome, `${origin}/`, 'library', views)
      await view.waitForFunction(() => crossOriginIsolated && 'orivon' in globalThis, undefined, { timeout: 30_000 })
      views.push(view)
      give(view)
    }
  }, 300_000)

  afterAll(async () => {
    await closeElectronApp(app)
    for (const server of servers) server.close()
    expect(await assertNoElectronSurvivors()).toEqual([])
  }, 60_000)

  it.concurrent.each(tests.map((test) => [test.name, test] as const))('%s', async (name, test) => {
    const view = await take()
    try {
      const run = { program: `/${test.wasm}`, args: test.args, env: test.env, beside: test.libs.map((file) => `/${file}`), limitMs: test.seconds * 2000 }
      const result = await view.evaluate(async (run): Promise<Result> => await (globalThis as unknown as { library: { run: (r: unknown) => Promise<Result> } }).library.run(run), run)
      const same = result.stdout === test.expected
      if (REPORT !== undefined) appendFileSync(REPORT, `${JSON.stringify({ name, same, ...result, ...(same ? {} : { expected: test.expected }) })}\n`)
      expect(result.stdout, `${result.error ?? ''}\n${result.stderr.slice(0, 600)}`).toBe(test.expected)
    } finally { give(view) }
  }, 3_600_000)
})
