// The address table for names written with an `@`: which host a name opens at, and where the bar shows the name instead of the host.

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ADDRESSES } from '../address.js'
import { routeDomains, routeNothing } from './name-router.test-helpers.js'

beforeEach(() => { routeDomains('names'); ADDRESSES.openWrittenNames('.names') })
afterEach(() => { routeNothing(); ADDRESSES.openWrittenNames(undefined) })

describe('names written with an @ in the address table', () => {
  it('opens a name at its host and tells the name of a host', () => {
    expect(ADDRESSES.opensWrittenNames()).toBe(true)
    expect(ADDRESSES.hostOfWrittenName('alice@bitcoin')).toBe('alice--bitcoin.names')
    expect(ADDRESSES.writtenName('alice--bitcoin.names')).toBe('alice@bitcoin')
    expect(ADDRESSES.writtenName('bitcoin.names')).toBe('@bitcoin')
    expect(ADDRESSES.writtenName('example.com')).toBeUndefined()
  })

  it('knows none while no integration serves such names, or while the engine answers the namespace', () => {
    routeNothing()
    expect(ADDRESSES.hostOfWrittenName('alice@bitcoin')).toBeUndefined()
    expect(ADDRESSES.writtenName('alice--bitcoin.names')).toBeUndefined()
    routeDomains('names')
    ADDRESSES.openWrittenNames(undefined)
    expect(ADDRESSES.opensWrittenNames()).toBe(false)
    expect(ADDRESSES.hostOfWrittenName('alice@bitcoin')).toBeUndefined()
    expect(ADDRESSES.displayUrl('http://alice--bitcoin.names/')).toBe('http://alice--bitcoin.names/')
  })

  it.each([
    ['http://alice--bitcoin.names/', 'alice@bitcoin'],
    ['http://alice--bitcoin.names:80/', 'alice@bitcoin'],
    ['http://sub.alice--bitcoin.names/a/b?c=d#e', 'sub.alice@bitcoin/a/b?c=d#e'],
    ['http://alice--bitcoin.names/?q', 'alice@bitcoin/?q'],
    ['http://bitcoin.names/', '@bitcoin'],
    ['http://user:pw@alice--bitcoin.names/', 'alice@bitcoin']
  ])('shows %s as %s', (url, shown) => {
    expect(ADDRESSES.displayUrl(url)).toBe(shown)
  })

  it.each(['https://alice--bitcoin.names/', 'http://alice--bitcoin.names:8080/x', 'http://a--b--c.names/', 'http://bitcoin@example.com.evil.test/x'])('never shows %s as a name', (url) => {
    expect(ADDRESSES.displayUrl(url)).not.toMatch(/@/)
  })

  it('shows an origin and a site as the name', () => {
    expect(ADDRESSES.displayOrigin('http://alice--bitcoin.names')).toBe('alice@bitcoin')
    expect(ADDRESSES.displayOrigin('https://alice--bitcoin.names')).toBe('https://alice--bitcoin.names')
    expect(ADDRESSES.shownSite('http://alice--bitcoin.names/a?b')).toBe('alice@bitcoin')
    expect(ADDRESSES.shownSite('http://bitcoin.names/a')).toBe('@bitcoin')
  })
})
