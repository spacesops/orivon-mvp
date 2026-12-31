// The one plain http request the guard lets through: that of a name written with an `@`, and only on the answer of one of Orivon's own listeners.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADDRESSES } from '../../../protocols/address.js'
import { routeDomains, routeNothing } from '../../../protocols/tests/name-router.test-helpers.js'
import { loadRefusals } from '../load-refusals.js'
import { opensPlain, setNameFrontAnswer, verifierNameGuard } from '../verifier-name-guard.js'
import type { VerifierNameGuard } from '../verifier-name-guard.js'
import { forgetSystemSettings, systemSettingsAre } from './mirror-status.test-helpers.js'

const FRONT = 'PROXY 127.0.0.1:4321'
const NAME = 'http://alice--bitcoin.names/'
const details = (url: string, webContentsId: number): { url: string, resourceType: string, webContentsId: number } => ({ url, resourceType: 'mainFrame', webContentsId })
const guard = (answer: string, over: Partial<VerifierNameGuard> = {}): VerifierNameGuard => ({ followsSystem: () => true, ask: async () => answer, allowsPlain: () => false, note: vi.fn(), ...over })

beforeEach(() => { systemSettingsAre(); routeDomains('names'); ADDRESSES.openWrittenNames('.names'); setNameFrontAnswer(() => FRONT) })
afterEach(() => { forgetSystemSettings(); routeNothing(); ADDRESSES.openWrittenNames(undefined); setNameFrontAnswer(undefined) })

describe('which plain requests may be asked about', () => {
  it('are those over http for a host that stands for a written name', () => {
    expect(opensPlain(NAME)).toBe(true)
    for (const url of ['https://alice--bitcoin.names/', 'ws://alice--bitcoin.names/', 'http://a--b--c.names/', 'http://example.com/', 'not a url']) expect(opensPlain(url), url).toBe(false)
  })
})

describe('the guard of a session, for such a name', () => {
  it('lets it go to the name front', async () => {
    expect(await verifierNameGuard(guard(FRONT))(details(NAME, 61), {})).toEqual({})
  })

  it('cancels it on DIRECT, on a proxy of the computer\'s, and on a list that has one', async () => {
    expect(await verifierNameGuard(guard('DIRECT'))(details(NAME, 62), {})).toEqual({ cancel: true })
    expect(loadRefusals.claims(62, NAME)).toBe('unsure')
    expect(await verifierNameGuard(guard('PROXY 10.0.0.1:3128'))(details(NAME, 63), {})).toEqual({ cancel: true })
    expect(loadRefusals.claims(63, NAME)).toBe('would-see')
    expect(await verifierNameGuard(guard(`${FRONT}; PROXY 10.0.0.1:3128`))(details(NAME, 64), {})).toEqual({ cancel: true })
  })

  it('never asks a session that would run the computer\'s own script about it', async () => {
    const ask = vi.fn(async () => FRONT)
    expect(await verifierNameGuard(guard(FRONT, { ask, runsSystemCode: () => true }))(details(NAME, 65), {})).toEqual({ cancel: true })
    expect(ask).not.toHaveBeenCalled()
  })

  it('still cancels its WebSocket, and a plain request for a host that is no written name', async () => {
    const ask = vi.fn(async () => FRONT)
    const handler = verifierNameGuard(guard(FRONT, { ask }))
    expect(await handler(details('ws://alice--bitcoin.names/', 66), {})).toEqual({ cancel: true })
    expect(await handler(details('http://a--b--c.names/', 67), {})).toEqual({ cancel: true })
    expect(loadRefusals.claims(67, 'http://a--b--c.names/')).toBe('plain')
    expect(ask).not.toHaveBeenCalled()
  })
})
