// A verified Spaces zone as `NAMES_0_3` answers a name: each address of its `addr` record keyed `ipv4` becomes one `ipv4` record. Every other record is left out.

/** One record of a zone, as `fabric-web` gives it. */
interface ZoneRecord { readonly type?: unknown, readonly key?: unknown, readonly value?: unknown }

export interface SpacesAnswer {
  readonly ownerDefault: null
  readonly records: readonly { readonly type: 'ipv4', readonly value: string }[]
  readonly provenance: { readonly by: string, readonly proven: false }
}

/** The name an answer's `provenance.by` carries; the browser writes its own word for the row in its place. */
export const SOURCE = 'Spaces relays'
/** The most records an answer of `NAMES_0_3` holds. */
const MAX_RECORDS = 16
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?!$)|$)){4}$/

/** The IPv4 addresses `records` names, in their order, each once. Text that is no address is left out: the browser refuses a whole answer that holds one. */
export function addressesIn (records: unknown): readonly string[] {
  if (!Array.isArray(records)) return []
  const found = (records as (ZoneRecord | null)[]).flatMap((record) => record?.type === 'addr' && record.key === 'ipv4' && Array.isArray(record.value) ? record.value as unknown[] : [])
  return [...new Set(found.filter((value): value is string => typeof value === 'string' && IPV4.test(value)))].slice(0, MAX_RECORDS)
}

/** The answer for `addresses`; none is an answer of no records, which is a name with no website. The relays' word is checked against each other and not against the chain, so it is never `proven`. */
export const answerOf = (addresses: readonly string[]): SpacesAnswer => ({
  ownerDefault: null,
  records: addresses.map((value) => ({ type: 'ipv4', value })),
  provenance: { by: SOURCE, proven: false }
})
