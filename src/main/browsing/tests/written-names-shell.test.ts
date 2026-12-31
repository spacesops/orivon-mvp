// A name written with an `@`, from the address bar to what the shell says about its page. Each part has its own spec; these are the cases of such a name alone.

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ADDRESSES } from '../../../protocols/address.js'
import { routeDomains, routeNothing } from '../../../protocols/tests/name-router.test-helpers.js'
import { formatAddress } from '../../../renderer/chrome/address-format.js'
import { formatOriginForDisplay } from '../../consent/grant-prompt-origin.js'
import { faviconHost } from '../../history/favicon-host.js'
import { verbatimRow } from '../../omnibox/verbatim-row.js'
import { upgradeTarget } from '../../privacy/https-only.js'
import { connectionSignal } from '../../shell/signals/connection.js'
import { signalState } from '../../shell/tab-signals.js'
import { NAME_REJECTIONS, parseOmniboxInput } from '../omnibox.js'

const search = (query: string): string => `https://search.test/?q=${encodeURIComponent(query)}`
const typed = (text: string): ReturnType<typeof parseOmniboxInput> => parseOmniboxInput(text, () => false, search)
const LONG = `${'a'.repeat(40)}@${'b'.repeat(40)}`

beforeEach(() => { routeDomains('names'); ADDRESSES.openWrittenNames('.names') })
afterEach(() => { routeNothing(); ADDRESSES.openWrittenNames(undefined) })

describe('typing a name written with an @', () => {
  it.each([
    ['alice@bitcoin', 'http://alice--bitcoin.names/'],
    [' alice@bitcoin/a?b=c#d ', 'http://alice--bitcoin.names/a?b=c#d'],
    ['sub.alice@bitcoin', 'http://sub.alice--bitcoin.names/'],
    ['@bitcoin', 'http://bitcoin.names/'],
    ['alice--bitcoin.names', 'http://alice--bitcoin.names/'],
    ['https://alice--bitcoin.names/', 'https://alice--bitcoin.names/']
  ])('%s opens %s', (text, url) => {
    expect(typed(text)).toEqual({ kind: 'url', url })
  })

  it.each(['alice@gmail.com', 'mail alice@bitcoin', 'alice@', 'Alice@bitcoin'])('%s is a search', (text) => {
    expect(typed(text)).toEqual({ kind: 'search', url: search(text) })
  })

  it('searches after a question mark', () => {
    expect(typed('? alice@bitcoin')).toEqual({ kind: 'search', url: search('alice@bitcoin') })
  })

  it('refuses a name no host can stand for, and says why in the dropdown', () => {
    expect(typed('xn--caf-dma@bitcoin')).toEqual({ kind: 'reject', reason: NAME_REJECTIONS.international })
    expect(typed(LONG)).toEqual({ kind: 'reject', reason: NAME_REJECTIONS['too-long'] })
    const row = (text: string): string | undefined => verbatimRow(text, { classify: typed, isInternal: () => false, engineName: 'Test' })?.meta
    expect(row('xn--caf-dma@bitcoin')).toMatch(/cannot open/i)
    expect(row(LONG)).toMatch(/too long/i)
  })

  it('is a search while no integration serves such names', () => {
    ADDRESSES.openWrittenNames(undefined)
    expect(typed('alice@bitcoin')).toEqual({ kind: 'search', url: search('alice@bitcoin') })
    expect(typed(LONG)).toEqual({ kind: 'search', url: search(LONG) })
  })
})

describe('what the shell says of its page', () => {
  const connectionOfTab = (url: string): unknown => signalState({ view: {}, internalPage: null } as never, { getURL: () => url } as never, [connectionSignal])['connection']

  it('is not secure at the plain address, and carries no lock at an https one', () => {
    expect(connectionOfTab('http://alice--bitcoin.names/')).toBe('insecure')
    expect(connectionOfTab('https://alice--bitcoin.names/')).toBe('none')
  })

  it('asks before it opens in plain text when the person wants secure connections only', () => {
    expect(upgradeTarget('http://alice--bitcoin.names/a', () => false)).toBe('https://alice--bitcoin.names/a')
    expect(upgradeTarget('http://alice--bitcoin.names/a', () => true)).toBeNull()
    expect(upgradeTarget('http://other--.names/a', () => false)).toBeNull()
  })

  it('keeps its icon under the host it opens at', () => {
    expect(faviconHost('alice@bitcoin/a')).toBe('alice--bitcoin.names')
    expect(faviconHost('alice@bitcoin')).toBe(faviconHost('http://alice--bitcoin.names/'))
    expect(faviconHost(LONG)).toBeNull()
  })

  it('names it in a permission question as it is written, whole', () => {
    expect(formatOriginForDisplay('http://alice--bitcoin.names')).toBe('alice@bitcoin')
    expect(formatOriginForDisplay('http://a.b.c.d.alice--bitcoin.names')).toBe('a.b.c.d.alice@bitcoin')
  })
})

describe('the name drawn in the address bar', () => {
  const drawn = (text: string, full = false): Array<[string, string]> => formatAddress(text, { full }).map((part) => [part.text, part.tone])

  it('is strong, with the path and a sub-name\'s own label quiet', () => {
    expect(drawn('alice@bitcoin')).toEqual([['alice@bitcoin', 'strong']])
    expect(drawn('@bitcoin/a')).toEqual([['@bitcoin', 'strong'], ['/a', 'dim']])
    expect(drawn('sub.alice@bitcoin/a?b')).toEqual([['sub.', 'dim'], ['alice@bitcoin', 'strong'], ['/a?b', 'dim']])
  })
})
