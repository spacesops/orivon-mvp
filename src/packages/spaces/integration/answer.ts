// A verified Spaces zone as `NAMES_0_3` answers a name: each value of a record whose key names something Orivon opens becomes one record. Every other record is left out.

/** One record of a zone, as `fabric-web` gives it: the value of a `txt` or an `addr` is a list of texts, and that of a `blob` is its bytes in base64. */
interface ZoneRecord { readonly type?: unknown, readonly key?: unknown, readonly value?: unknown }

export interface SpacesRecord { readonly type: string, readonly value: string }

export interface SpacesAnswer {
  readonly ownerDefault: null
  readonly records: readonly SpacesRecord[]
  readonly provenance: { readonly by: string, readonly proven: false }
}

/** The name an answer's `provenance.by` carries; the browser writes its own word for the row in its place. */
export const SOURCE = 'Spaces relays'
/** The most records an answer of `NAMES_0_3` holds. */
const MAX_RECORDS = 16
/** The longest value of one: the browser refuses a whole answer that holds a longer one, or a type the standard does not list. */
const MAX_VALUE = 2048
/**
 * The type of `NAMES_0_3` each Spaces key stands for. A key has no capital letter, so `contenthash` is `contentHash`. A protocol keeps its bare name:
 * the browser itself reads `ipfs` as the `content.ipfs` of a `.eth` name, and the others likewise.
 */
const TYPES: ReadonlyMap<unknown, string> = new Map([
  ['contenthash', 'contentHash'],
  ...['ipfs', 'bzz', 'arw', 'magnet', 'ethfs', 'web3', 'https', 'http', 'ddoc', 'ipv4', 'ipv6'].map((key): [string, string] => [key, key])
])
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?!$)|$)){4}$/

/** The values of a record: an address is read from an `addr` alone, and the bytes of a `contenthash` blob are written as `0x` and hexadecimal, as `contentHash` takes them. */
function valuesOf ({ type, key, value }: ZoneRecord): readonly unknown[] {
  if (type === 'blob' && key === 'contenthash' && typeof value === 'string') return [`0x${Array.from(atob(value), (byte) => byte.charCodeAt(0).toString(16).padStart(2, '0')).join('')}`]
  if (type === 'txt' && (key === 'ipv4' || key === 'ipv6')) return []
  return (type === 'addr' || type === 'txt') && Array.isArray(value) ? value : []
}

/** What `records` names that Orivon opens, in their order, each once. Text that is no IPv4 address is left out of the `ipv4` ones; the browser reads every other value itself. */
export function recordsIn (records: unknown): readonly SpacesRecord[] {
  if (!Array.isArray(records)) return []
  const found = new Map<string, SpacesRecord>()
  for (const record of records as (ZoneRecord | null)[]) {
    const type = TYPES.get(record?.key)
    if (record === null || type === undefined) continue
    for (const value of valuesOf(record)) {
      if (typeof value === 'string' && value.length <= MAX_VALUE && (type !== 'ipv4' || IPV4.test(value))) found.set(`${type} ${value}`, { type, value })
    }
  }
  return [...found.values()].slice(0, MAX_RECORDS)
}

/** The answer that carries `records`; none is a name with no website. The relays' word is checked against each other and not against the chain, so it is never `proven`. */
export const answerOf = (records: readonly SpacesRecord[]): SpacesAnswer => ({
  ownerDefault: null,
  records,
  provenance: { by: SOURCE, proven: false }
})
