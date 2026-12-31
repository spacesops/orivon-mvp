// `writtenWith` of a name resolver: read back as declared, and refused wherever a written name would not stand for one host at a server's address.

import { describe, expect, it } from 'vitest'
import type { Integration } from '../../../contracts/index.js'
import { parseManifest } from '../manifest.js'
import { SAMPLES } from './integration-samples.js'

const SPACES = { ...SAMPLES['name-resolution'], namespaces: ['.example'], codes: ['NAMES_0_3'], writtenWith: '@' }

function parsed (integration: Record<string, unknown>): ReturnType<typeof parseManifest> {
  return parseManifest(JSON.stringify({ orivonApiVersion: 0, id: 'app.test', name: 'Test', version: '1.0.0', entry: 'index.html', capabilities: {}, integrations: [integration] }))
}

function read (integration: Record<string, unknown>): readonly Integration[] | undefined {
  const result = parsed(integration)
  if (!result.ok) throw new Error(result.reason)
  return result.manifest.integrations
}

function rejection (integration: Record<string, unknown>): string {
  const result = parsed(integration)
  if (result.ok) throw new Error('the manifest was accepted')
  return result.reason
}

describe('manifest.integrations: names written with an @', () => {
  it('reads the member back unchanged, and leaves it out of a declaration that has none', () => {
    expect(read(SPACES)).toEqual([SPACES])
    const { writtenWith: _, ...hosts } = SPACES
    expect(read(hosts)).toEqual([hosts])
  })

  it('takes it beside the codes that go with a lookup', () => {
    const sample = { ...SPACES, codes: ['NAMES_0_1', 'NAMES_0_3', 'NAMES_PAY_0_1'] }
    expect(read(sample)).toEqual([sample])
  })

  it.each([
    ['another character', { writtenWith: '#' }, 'integrations[0].writtenWith must be "@"'],
    ['a yes', { writtenWith: true }, 'integrations[0].writtenWith must be "@"'],
    ['two namespaces', { namespaces: ['.example', '.sol'] }, 'integrations[0].writtenWith needs exactly one namespace'],
    ['every name', { namespaces: ['*'] }, 'integrations[0].writtenWith needs exactly one namespace'],
    ['no server address', { codes: ['NAMES_0_1'] }, 'integrations[0].writtenWith needs NAMES_0_3 in codes'],
    ['no codes', { codes: undefined }, 'integrations[0].writtenWith needs NAMES_0_3 in codes']
  ])('refuses it with %s', (_what, change, reason) => {
    expect(rejection({ ...SPACES, ...change })).toContain(reason)
  })

  it('skips a declaration of another type that carries it, and lists why', () => {
    const result = parsed({ ...SAMPLES['data-gathering'], writtenWith: '@' })
    if (!result.ok) throw new Error(result.reason)
    expect(result.manifest.integrations ?? []).toEqual([])
    expect(result.ignoredIntegrations[0]).toContain('"writtenWith"')
  })
})
