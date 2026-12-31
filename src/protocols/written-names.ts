// Names written with an `@` (`alice@place`) and the URL hosts they open at. A URL cannot hold one: `http://alice@place/` is the user `alice` at the
// host `place`. So a name system whose names are written that way is served under a namespace of its own (`.example`), and this is the one mapping
// between the two: `alice@place` is `alice--place.example`, `sub.alice@place` is `sub.alice--place.example`, `@place` is `place.example`.
// The last name label and the space share one label, so each name is a site of its own and no two names of a space share cookies. Pure.

/** The most characters of one host label (RFC 1035) and of a host. */
const MAX_LABEL = 63
const MAX_HOST = 253

/** The two hyphens between the last name label and the space. No label may hold two in a row, so they are found again in one way only. */
const JOIN = '--'

/** A label of a written name: lower-case letters, digits and single hyphens inside. `xn--` holds two hyphens, so an internationalised label is none. */
const LABEL = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Text shaped as a written name, whatever its labels hold: at most one `@`-free part, an `@`, and one label with no dot. An e-mail address has a dot after the `@`, so it is none. */
const SHAPE = /^([^\s@/?#:]*)@([^\s@/?#:.]+)$/

/** Typed or shown text split where a written name would end: the name, and the path, query or fragment after it. */
const NAME_AND_REST = /^([^\s/?#]+)([/?#][\s\S]*)?$/

const isHost = (host: string): boolean => host.length <= MAX_HOST && host.split('.').every((label) => label.length <= MAX_LABEL)

/** Whether `text` has the shape of a written name, one that no host can stand for included (`Alice@place`, a label that is too long). */
export function looksWritten (text: string): boolean {
  return SHAPE.test(text)
}

/** The host `written` opens at under `namespace` (`.example`), or undefined when it is no written name or no host can stand for it. */
export function hostOfWritten (written: string, namespace: string): string | undefined {
  const match = SHAPE.exec(written)
  if (match === null) return undefined
  const [, before = '', space = ''] = match
  const labels = before === '' ? [] : before.split('.')
  if (![...labels, space].every((label) => LABEL.test(label))) return undefined
  const last = labels.pop()
  // `xn--space` is what a URL parser takes for an internationalised label, and refuses.
  if (last === 'xn') return undefined
  const host = `${[...labels, last === undefined ? space : `${last}${JOIN}${space}`].join('.')}${namespace}`
  return isHost(host) ? host : undefined
}

/** The name `host` stands for under `namespace`: `hostOfWritten` reversed. Undefined for a host that no written name opens at. */
export function writtenOfHost (host: string, namespace: string): string | undefined {
  const lowered = host.toLowerCase()
  if (!lowered.endsWith(namespace)) return undefined
  const labels = lowered.slice(0, -namespace.length).split('.')
  const joined = labels.pop() ?? ''
  const [last, space, ...more] = joined.split(JOIN)
  const written = space === undefined
    ? (labels.length === 0 ? `@${joined}` : undefined)
    : more.length === 0 ? `${[...labels, last].join('.')}@${space}` : undefined
  return written !== undefined && hostOfWritten(written, namespace) === lowered ? written : undefined
}

/** `text` as the written name it starts with and what follows it, when it starts with one. */
export function splitWritten (text: string): { readonly name: string, readonly rest: string } | undefined {
  const match = NAME_AND_REST.exec(text)
  const name = match?.[1]
  return name !== undefined && looksWritten(name) ? { name, rest: match?.[2] ?? '' } : undefined
}

/** Why text shaped as a written name has no host, when it is one its name system may still hold: a label in another script (`xn--`, or `xn` before the `@`, which would read as one), or labels too long to share one host label. */
export type NoHost = 'international' | 'too-long'

/** Why `written` has no host, or undefined when it has one or is no name at all (`Alice@place`). */
export function whyNoHost (written: string): NoHost | undefined {
  const match = SHAPE.exec(written)
  if (match === null) return undefined
  const [, before = '', space = ''] = match
  const labels = [...(before === '' ? [] : before.split('.')), space]
  if (labels.at(-2) === 'xn' && labels.every((label) => LABEL.test(label))) return 'international'
  if (labels.some((label) => label.startsWith('xn--')) && labels.every((label) => /^[a-z0-9-]+$/.test(label))) return 'international'
  return labels.every((label) => LABEL.test(label)) && hostOfWritten(written, '.x') === undefined ? 'too-long' : undefined
}
