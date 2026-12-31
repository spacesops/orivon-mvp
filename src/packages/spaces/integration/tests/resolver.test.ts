import { describe, expect, it, vi } from 'vitest'
import type { Mock } from 'vitest'
import type { IntegrationCallContext } from '../../../../contracts/index.js'
import { answerOf, recordsIn } from '../answer.js'
import { ANSWER_MS, createSpacesLookup, LookupFailed, MAX_ANSWERS, ROOTS_MS } from '../lookup.js'
import type { FabricClient, SpacesLookup } from '../lookup.js'
import { relayFetch } from '../relay-fetch.js'
import { createSpacesNames } from '../resolver.js'

const addr = (...value: unknown[]): unknown => ({ type: 'addr', key: 'ipv4', value })
const zoneOf = (...records: unknown[]): { toJson: () => unknown } => ({ toJson: () => ({ records }) })
const SERVER = '68.183.128.132'
const AT_SERVER = [{ type: 'ipv4', value: SERVER }]

describe('the records of a zone', () => {
  const txt = (key: string, ...value: unknown[]): unknown => ({ type: 'txt', key, value })

  it('are the addresses of its addr record keyed ipv4, each once and in order', () => {
    expect(recordsIn([txt('ipv4', '1.1.1.1'), { type: 'addr', key: 'btc', value: ['bc1q'] }, addr(SERVER, '8.8.8.8', SERVER)])).toEqual([...AT_SERVER, { type: 'ipv4', value: '8.8.8.8' }])
    expect(recordsIn([{ type: 'addr', key: 'ipv6', value: ['2606:2800:220:1::248'] }])).toEqual([{ type: 'ipv6', value: '2606:2800:220:1::248' }])
  })

  it('leave out text that is no IPv4 address, whatever holds it', () => {
    expect(recordsIn([addr('256.1.1.1', '1.2.3', '01.2.3.4', '1.2.3.4 ', '1.2.3.4.', '::1', 7, null), { type: 'addr', key: 'ipv4', value: SERVER }, null])).toEqual([])
    for (const records of [undefined, null, {}, 'x']) expect(recordsIn(records)).toEqual([])
  })

  it('are the content it names too, under the name the standard has for each protocol', () => {
    const records = [txt('ipfs', 'ipfs://bafy'), { type: 'addr', key: 'bzz', value: ['bzz://ab'] }, txt('https', 'https://example.com/'), addr(SERVER)]
    expect(recordsIn(records)).toEqual([{ type: 'ipfs', value: 'ipfs://bafy' }, { type: 'bzz', value: 'bzz://ab' }, { type: 'https', value: 'https://example.com/' }, ...AT_SERVER])
  })

  it('hold a contenthash as contentHash, from its text or from its bytes', () => {
    const found = [{ type: 'contentHash', value: '0xe30101ff' }]
    expect(recordsIn([txt('contenthash', '0xe30101ff')])).toEqual(found)
    expect(recordsIn([{ type: 'blob', key: 'contenthash', value: '4wEB/w==' }])).toEqual(found)
  })

  it('leave out what the browser would refuse the whole answer for: a key it has no type for, and a value too long', () => {
    expect(recordsIn([{ type: 'seq', version: 5 }, txt('type', 'spaces-webproxy'), txt('website', 'https://example.com/'), txt('constructor', 'x'), { type: 'blob', key: 'ipfs', value: '4wEB/w==' }, txt('ipfs', 'x'.repeat(2049)), addr(SERVER)])).toEqual(AT_SERVER)
  })

  it('are at most the sixteen an answer holds, and never said to be proven', () => {
    const many = recordsIn([addr(...Array.from({ length: 40 }, (_, at) => `8.8.8.${String(at)}`))])
    expect(many).toHaveLength(16)
    expect(answerOf(AT_SERVER)).toEqual({ ownerDefault: null, records: AT_SERVER, provenance: { by: 'Spaces relays', proven: false } })
  })
})

interface FabricMocks { resolve: Mock<FabricClient['resolve']>, refreshSemiTrusted: Mock<FabricClient['refreshSemiTrusted']>, badge: Mock<FabricClient['badge']> }

function rig (over: Partial<FabricClient> = {}) {
  let at = 1_000
  const fabric: FabricMocks = {
    resolve: vi.fn(over.resolve ?? (async () => zoneOf(addr(SERVER)))),
    refreshSemiTrusted: vi.fn(over.refreshSemiTrusted ?? (async () => ({ quorumMet: true, trustId: 'root' }))),
    badge: vi.fn(over.badge ?? (() => 'none'))
  }
  const client = vi.fn(async (): Promise<FabricClient> => fabric)
  return { fabric, client, lookup: createSpacesLookup({ client, now: () => at }), later: (ms: number) => { at += ms } }
}

describe('the lookup of a name', () => {
  it('agrees on the roots once, before it reads the first name', async () => {
    const { fabric, client, lookup } = rig()
    expect(await lookup('retro@space')).toEqual(AT_SERVER)
    await lookup('alice@bitcoin')
    expect(client).toHaveBeenCalledTimes(1)
    expect(fabric.refreshSemiTrusted).toHaveBeenCalledTimes(1)
    expect(fabric.refreshSemiTrusted.mock.invocationCallOrder[0]).toBeLessThan(fabric.resolve.mock.invocationCallOrder[0] as number)
  })

  it('shares a lookup between two asks and gives its answer again for a minute', async () => {
    const { fabric, lookup, later } = rig()
    await Promise.all([lookup('retro@space'), lookup('retro@space')])
    later(ANSWER_MS - 1)
    await lookup('retro@space')
    expect(fabric.resolve).toHaveBeenCalledTimes(1)
    later(1)
    await lookup('retro@space')
    expect(fabric.resolve).toHaveBeenCalledTimes(2)
  })

  it('asks for the roots again after half an hour', async () => {
    const { fabric, lookup, later } = rig()
    await lookup('retro@space')
    later(ROOTS_MS)
    await lookup('retro@space')
    expect(fabric.refreshSemiTrusted).toHaveBeenCalledTimes(2)
  })

  it('answers a name nobody holds with no address', async () => {
    expect(await rig({ resolve: async () => null }).lookup('nobody@space')).toEqual([])
    const noSpace = async (): Promise<null> => { throw new Error('verification error: Error: space @nobody not found in proof') }
    expect(await rig({ resolve: noSpace }).lookup('@nobody')).toEqual([])
  })

  it('refuses a zone checked against roots the pinned relays did not agree on', async () => {
    await expect(rig({ badge: () => 'unverified' }).lookup('retro@space')).rejects.toThrow(LookupFailed)
  })

  it('reads no name while too few relays agree and none ever did, and asks them again for the next', async () => {
    const refreshSemiTrusted = vi.fn<FabricClient['refreshSemiTrusted']>(async () => ({ quorumMet: false, trustId: null }))
    const { fabric, lookup } = rig({ refreshSemiTrusted })
    await expect(lookup('retro@space')).rejects.toThrow('too few')
    expect(fabric.resolve).not.toHaveBeenCalled()
    refreshSemiTrusted.mockResolvedValue({ quorumMet: true, trustId: 'root' })
    expect(await lookup('retro@space')).toEqual(AT_SERVER)
  })

  it('goes on with roots agreed on earlier when the relays do not agree now', async () => {
    const refreshSemiTrusted = vi.fn<FabricClient['refreshSemiTrusted']>(async () => ({ quorumMet: false, trustId: 'earlier' }))
    const { lookup } = rig({ refreshSemiTrusted })
    expect(await lookup('retro@space')).toEqual(AT_SERVER)
    await lookup('alice@bitcoin')
    expect(refreshSemiTrusted).toHaveBeenCalledTimes(2)
  })

  it('keeps no failure: the next ask looks again, a client that did not start included', async () => {
    const { fabric, client, lookup } = rig()
    client.mockRejectedValueOnce(new Error('no file'))
    await expect(lookup('retro@space')).rejects.toThrow('did not start: no file')
    fabric.resolve.mockRejectedValueOnce(new Error('bad proof'))
    await expect(lookup('retro@space')).rejects.toThrow('could not be checked: bad proof')
    expect(await lookup('retro@space')).toEqual(AT_SERVER)
  })

  it('holds a bounded number of answers', async () => {
    const { fabric, lookup } = rig()
    for (let at = 0; at <= MAX_ANSWERS; at++) await lookup(`n${String(at)}@space`)
    await lookup('n0@space')
    expect(fabric.resolve).toHaveBeenCalledTimes(MAX_ANSWERS + 2)
  })
})

describe('the resolver of NAMES_0_3', () => {
  const contextOf = (signal: AbortSignal = new AbortController().signal): IntegrationCallContext & { progress: ReturnType<typeof vi.fn> } => ({ signal, progress: vi.fn() }) as never
  const names = (lookup: SpacesLookup) => createSpacesNames({ lookup, refusal: (reason) => new Error(`refused: ${reason}`), unavailable: (words) => new Error(`unavailable: ${words}`) })

  it('looks up the name a host stands for, and says so', async () => {
    const lookup = vi.fn<SpacesLookup>(async () => AT_SERVER)
    const context = contextOf()
    expect(await names(lookup).resolve(context, 'retro--space.spaces')).toEqual(answerOf(AT_SERVER))
    expect(lookup).toHaveBeenCalledExactlyOnceWith('retro@space')
    expect(context.progress).toHaveBeenCalledWith('Asking the Spaces relays about retro@space')
  })

  it('answers a host no name opens at with no record, and asks no relay', async () => {
    const lookup = vi.fn<SpacesLookup>()
    for (const host of ['www.bitcoin.spaces', 'alice--test.spaces', 'example.com']) expect(await names(lookup).resolve(contextOf(), host), host).toEqual(answerOf([]))
    expect(lookup).not.toHaveBeenCalled()
  })

  it.each([undefined, 7, '', 'Retro--space.spaces', 'retro@space', 'a b.spaces', 'a'.repeat(254)])('refuses %j, which is no host', async (host) => {
    await expect(names(vi.fn()).resolve(contextOf(), host)).rejects.toThrow('refused')
  })

  it('says why a lookup failed, and ends with the call', async () => {
    await expect(names(async () => { throw new LookupFailed('too few relays') }).resolve(contextOf(), 'retro--space.spaces')).rejects.toThrow('unavailable: too few relays')
    const ended = new AbortController()
    const waiting = names(async () => await new Promise(() => {})).resolve(contextOf(ended.signal), 'retro--space.spaces')
    ended.abort()
    await expect(waiting).rejects.toThrow('unavailable: retro@space could not be checked in time.')
  })
})

describe('the fetch the relays are asked with', () => {
  it('reaches the pinned relays and no other server, and asks none of them for more', async () => {
    const fetch = vi.fn(async () => new Response('ok'))
    const held = relayFetch(fetch)
    expect(await (await held('https://relay-atlas.spacesprotocol.org/query?q=1', { method: 'POST' })).text()).toBe('ok')
    expect(fetch).toHaveBeenCalledExactlyOnceWith('https://relay-atlas.spacesprotocol.org/query?q=1', { method: 'POST' })
    expect(await (await held('https://relay-atlas.spacesprotocol.org/peers')).json()).toEqual([])
    for (const url of ['https://relay.example.com/query', 'http://relay-atlas.spacesprotocol.org/query', 'https://relay-atlas.spacesprotocol.org:8443/query']) await expect(held(url), url).rejects.toThrow(TypeError)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
