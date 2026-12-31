// A plain http exchange with the server of a name written with an `@`, through a front on a real socket: what the server is sent, and what comes back of its redirects.

import { createServer, request } from 'node:http'
import type { IncomingHttpHeaders, IncomingMessage, Server } from 'node:http'
import { connect as netConnect } from 'node:net'
import type { AddressInfo, Socket } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { hostOfWritten, writtenOfHost } from '../../../protocols/written-names.js'
import { startRouteFront } from '../front.js'
import type { RouteFront } from '../front.js'
import { hostHeaderOf, noPageRefusal, NOT_CHECKED, NOTHING_HERE, redirectOf } from '../written-hosts.js'
import type { WrittenNames } from '../written-hosts.js'

const NAMES: WrittenNames = { writtenName: (host) => writtenOfHost(host, '.names'), hostOfWrittenName: (name) => hostOfWritten(name, '.names') }

describe('the Host a server is asked for', () => {
  it('is the written name at the port of plain http alone', () => {
    expect(hostHeaderOf('alice--bitcoin.names', 80, 'alice--bitcoin.names', NAMES)).toBe('alice@bitcoin')
    expect(hostHeaderOf('alice--bitcoin.names', 8080, 'alice--bitcoin.names:8080', NAMES)).toBe('alice--bitcoin.names:8080')
    expect(hostHeaderOf('example.com', 80, 'example.com', NAMES)).toBe('example.com')
  })
})

describe('a redirect of such a server', () => {
  it.each([
    ['http://alice@bitcoin/a?b#c', 'http://alice--bitcoin.names/a?b#c'],
    ['http://sub.alice@bitcoin', 'http://sub.alice--bitcoin.names'],
    ['//@bitcoin/a', '//bitcoin.names/a'],
    ['HTTPS://alice@bitcoin/', 'HTTPS://alice--bitcoin.names/'],
    ['http://alice@bitcoin:80/a', 'http://alice--bitcoin.names:80/a']
  ])('%s goes to %s', (location, to) => {
    expect(redirectOf(location, NAMES)).toBe(to)
  })

  it.each(['/a', 'a@b', '/alice@bitcoin', 'http://example.com/alice@bitcoin', 'http://alice@example.com/', 'http://user:pw@bitcoin/', 'http://Alice@bitcoin/', 'mailto:alice@bitcoin', ''])('%s is left as it is', (location) => {
    expect(redirectOf(location, NAMES)).toBe(location)
  })
})

describe('the page for a name whose lookup gave no address', () => {
  it('tells a name with no website from one that could not be checked', () => {
    expect(noPageRefusal('alice@bitcoin', 'not-found')).toMatchObject({ status: 404, title: NOTHING_HERE })
    expect(noPageRefusal('alice@bitcoin', 'stopped')).toMatchObject({ status: 503, title: NOT_CHECKED })
    expect(noPageRefusal('alice@bitcoin', 'unsupported')).toMatchObject({ status: 502, title: NOT_CHECKED })
    const failed = noPageRefusal('alice@bitcoin', 'failed' as never)
    expect(failed).toMatchObject({ status: 502, title: NOT_CHECKED })
    expect(failed.reason).toContain('alice@bitcoin')
  })
})

describe('the front of a name written with an @', () => {
  const cleanups: Array<() => Promise<void> | void> = []
  afterEach(async () => { while (cleanups.length > 0) await cleanups.pop()?.() })

  const listening = async (server: Server): Promise<number> => {
    await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
    cleanups.push(async () => { server.closeAllConnections(); await new Promise<void>((resolve) => { server.close(() => { resolve() }) }) })
    return (server.address() as AddressInfo).port
  }

  async function rig (answer: (req: IncomingMessage) => { readonly status?: number, readonly headers?: Record<string, string>, readonly body?: string }): Promise<{ readonly front: RouteFront, readonly seen: IncomingHttpHeaders[], readonly bodies: string[] }> {
    const seen: IncomingHttpHeaders[] = []
    const bodies: string[] = []
    const port = await listening(createServer((req, res) => {
      seen.push(req.headers)
      let body = ''
      req.on('data', (chunk: Buffer) => { body += chunk.toString() })
      req.on('end', () => {
        bodies.push(body)
        const { status = 200, headers = {}, body: text = 'ok' } = answer(req)
        res.writeHead(status, headers).end(text)
      })
    }))
    const dial = async (): Promise<Socket> => await new Promise((resolve, reject) => {
      const socket = netConnect({ host: '127.0.0.1', port })
      socket.once('connect', () => { resolve(socket) })
      socket.once('error', reject)
    })
    const front = await startRouteFront({ writtenNames: NAMES, pathOf: (host: string) => host.endsWith('.names') ? 'integration' : 'engine', integration: dial, open: dial } as never)
    cleanups.push(async () => { await front.close() })
    return { front, seen, bodies }
  }

  const asked = async (front: RouteFront, url: string, method = 'GET', body = ''): Promise<{ readonly status: number | undefined, readonly headers: IncomingHttpHeaders, readonly text: string }> => await new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: front.port, method, path: url, headers: { host: new URL(url).host, 'proxy-authorization': `Basic ${Buffer.from(`${front.username}:${front.secret}`).toString('base64')}` } }, (res) => {
      let text = ''
      res.on('data', (chunk: Buffer) => { text += chunk.toString() })
      res.on('end', () => { resolve({ status: res.statusCode, headers: res.headers, text }) })
    })
    req.once('error', reject)
    req.end(body)
  })

  it('asks its server for the written name, a form\'s body with it', async () => {
    const { front, seen, bodies } = await rig(() => ({ body: 'page' }))
    expect(await asked(front, 'http://alice--bitcoin.names/a')).toMatchObject({ status: 200, text: 'page' })
    await asked(front, 'http://alice--bitcoin.names/a', 'POST', 'q=1')
    expect(seen.map((headers) => headers.host)).toEqual(['alice@bitcoin', 'alice@bitcoin'])
    expect(bodies).toEqual(['', 'q=1'])
  })

  it('turns its redirect to a written name into the host that opens it, and leaves its other redirects', async () => {
    const { front } = await rig((req) => ({ status: 302, headers: { location: req.url === '/away' ? 'https://example.com/' : 'http://bob@bitcoin/next' } }))
    expect((await asked(front, 'http://alice--bitcoin.names/')).headers.location).toBe('http://bob--bitcoin.names/next')
    expect((await asked(front, 'http://alice--bitcoin.names/away')).headers.location).toBe('https://example.com/')
  })

  it('changes nothing for any other host', async () => {
    const { front, seen } = await rig(() => ({ status: 302, headers: { location: 'http://alice@bitcoin/' } }))
    expect((await asked(front, 'http://a--b--c.names/')).headers.location).toBe('http://alice@bitcoin/')
    expect(seen.map((headers) => headers.host)).toEqual(['a--b--c.names'])
  })
})
