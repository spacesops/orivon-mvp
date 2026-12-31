// The cases of the Spaces project's own parser (its test vectors for names with no credentials), then the hosts the browser asks about.

import { describe, expect, it } from 'vitest'
import { NotASpacesName, spacesName, spacesNameFromHost } from '../name.js'
import type { SpacesNameError } from '../name.js'

const why = (run: () => unknown): SpacesNameError | undefined => {
  try {
    run()
  } catch (error) {
    if (error instanceof NotASpacesName) return error.why
    throw error
  }
  return undefined
}

const LONGEST = 'a'.repeat(62)

describe('a Spaces name', () => {
  it.each(['alice@bitcoin', 'sub.alice@bitcoin', '@bitcoin', 'alice@xn--y9jia', 'example@bitcoin', `alice@${LONGEST}`, '1@2'])('%s is one', (text) => {
    expect(spacesName(text)).toBe(text)
  })

  it.each([
    ['', 'no-at'],
    ['alice', 'no-at'],
    ['alice#12-12-0', 'no-at'],
    ['user:pass@alice@bitcoin', 'too-many-ats'],
    ['@alice@bitcoin', 'too-many-ats'],
    ['Alice@bitcoin', 'upper-case'],
    ['alice@bitcoin ', 'label-characters'],
    ['user:pass@bitcoin', 'label-characters'],
    ['alice@-bitcoin', 'label-characters'],
    ['alice@bitcoin-', 'label-characters'],
    ['alice@bit.coin', 'label-characters'],
    ['alice@xn--', 'label-characters'],
    ['alice@bit--coin', 'label-hyphens'],
    ['alice@example', 'reserved-space'],
    ['alice@test', 'reserved-space'],
    ['alice@local', 'reserved-space'],
    ['.alice@bitcoin', 'empty-label'],
    ['alice..bob@bitcoin', 'empty-label'],
    ['alice.@bitcoin', 'empty-label'],
    ['alice@', 'empty-label'],
    [`alice@${LONGEST}a`, 'label-too-long'],
    [`${[LONGEST, LONGEST, LONGEST, LONGEST, 'ee'].join('.')}@bitcoin`, 'too-long']
  ] as const)('%s is none: %s', (text, reason) => {
    expect(why(() => spacesName(text))).toBe(reason)
  })
})

describe('the name a host stands for', () => {
  it.each([['retro--space.spaces', 'retro@space'], ['sub.alice--bitcoin.spaces', 'sub.alice@bitcoin'], ['bitcoin.spaces', '@bitcoin']])('%s is %s', (host, name) => {
    expect(spacesNameFromHost(host)).toBe(name)
  })

  it.each(['spaces', 'www.bitcoin.spaces', 'a--b--c.spaces', 'retro--space.example', 'alice--test.spaces', 'test.spaces'])('%s stands for none', (host) => {
    expect(why(() => spacesNameFromHost(host))).toBeDefined()
  })
})
