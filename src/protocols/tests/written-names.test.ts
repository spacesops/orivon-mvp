import { describe, expect, it } from 'vitest'
import { hostOfWritten, looksWritten, splitWritten, whyNoHost, writtenOfHost } from '../written-names.js'

const PAIRS = [
  ['alice@bitcoin', 'alice--bitcoin.example'],
  ['sub.alice@bitcoin', 'sub.alice--bitcoin.example'],
  ['a.b.alice@bitcoin', 'a.b.alice--bitcoin.example'],
  ['@bitcoin', 'bitcoin.example'],
  ['a-b@c-d', 'a-b--c-d.example'],
  ['alice@123', 'alice--123.example']
] as const

describe('the host of a name written with an @', () => {
  it.each(PAIRS)('%s is %s, and back', (written, host) => {
    expect(hostOfWritten(written, '.example')).toBe(host)
    expect(writtenOfHost(host, '.example')).toBe(written)
    expect(writtenOfHost(host.toUpperCase(), '.example')).toBe(written)
  })

  it.each(['alice@gmail.com', 'alice', 'alice@', '@', 'Alice@bitcoin', 'a--b@space', 'alice@a--b', '-a@space', 'a-@space', 'a..b@space', '.a@space', 'a b@space', 'a@b@c', 'a_b@space', 'xn--caf-dma@space', 'user:pass@space'])('%s has none', (written) => {
    expect(hostOfWritten(written, '.example')).toBeUndefined()
  })

  it('has none for the label `xn` before the @, whose host would read as an internationalised one', () => {
    expect(hostOfWritten('xn@space', '.example')).toBeUndefined()
    expect(hostOfWritten('sub.xn@space', '.example')).toBeUndefined()
    expect(whyNoHost('xn@space')).toBe('international')
    for (const [, host] of [...PAIRS, ['', hostOfWritten('ab@cd', '.example')], ['', hostOfWritten('xn.a@b', '.example')]]) expect(new URL(`http://${String(host)}/`).hostname).toBe(host)
  })

  it('shares one label between the last name label and the space, so both and the hyphens fit in 63 characters', () => {
    expect(hostOfWritten(`${'a'.repeat(31)}@${'b'.repeat(30)}`, '.example')).toBe(`${'a'.repeat(31)}--${'b'.repeat(30)}.example`)
    expect(hostOfWritten(`${'a'.repeat(31)}@${'b'.repeat(31)}`, '.example')).toBeUndefined()
    const label = 'a'.repeat(63)
    expect(hostOfWritten(`${label}.${label}.${label}.${label}@b`, '.example')).toBeUndefined()
  })

  it.each(['alice--bitcoin.sol', 'a--b--c.example', 'sub.bitcoin.example', 'x--y.alice--bitcoin.example', '--bitcoin.example', 'alice--.example', '.example', 'example', 'xn--caf-dma.example'])('%s stands for no name', (host) => {
    expect(writtenOfHost(host, '.example')).toBeUndefined()
  })
})

describe('text that starts with a written name', () => {
  it.each([
    ['alice@bitcoin', 'alice@bitcoin', ''],
    ['alice@bitcoin/a/b?c=d@e#f', 'alice@bitcoin', '/a/b?c=d@e#f'],
    ['@bitcoin?x', '@bitcoin', '?x'],
    ['Alice@bitcoin', 'Alice@bitcoin', '']
  ])('%s is a name and what follows it', (text, name, rest) => {
    expect(splitWritten(text)).toEqual({ name, rest })
  })

  it.each(['alice@gmail.com', 'alice@bitcoin:80', 'http://alice@bitcoin/', 'mail alice@bitcoin', 'example.com/alice@bitcoin', ''])('%s is not', (text) => {
    expect(splitWritten(text)).toBeUndefined()
    expect(looksWritten(text)).toBe(false)
  })
})

describe('why a name has no host', () => {
  it('tells an internationalised one from one that is too long, and says nothing of what is no name', () => {
    expect(whyNoHost('xn--caf-dma@bitcoin')).toBe('international')
    expect(whyNoHost('alice@xn--caf-dma')).toBe('international')
    expect(whyNoHost(`${'a'.repeat(40)}@${'b'.repeat(40)}`)).toBe('too-long')
    for (const text of ['alice@bitcoin', 'Alice@bitcoin', 'a--b@bitcoin', 'alice@gmail.com']) expect(whyNoHost(text), text).toBeUndefined()
  })
})
