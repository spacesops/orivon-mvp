// The Spaces name a host stands for, held to the rules of the protocol before any relay is asked. Only names written with an `@` are read here: a numeric
// name (`alice#12-12-0`) and a name with a login before it (`user:pass@alice@bitcoin`) have no host.
import { writtenOfHost } from '../../../protocols/written-names.js'
import { SPACES_NAMESPACE } from './declaration.js'

/** Why text is no Spaces name. */
export type SpacesNameError = 'no-at' | 'too-many-ats' | 'empty-label' | 'upper-case' | 'label-too-long' | 'label-characters' | 'label-hyphens' | 'reserved-space' | 'too-long'

export class NotASpacesName extends Error {
  constructor (readonly why: SpacesNameError, message: string) {
    super(message)
    this.name = 'NotASpacesName'
  }
}

const MAX_LABEL = 62
/** A name is written on the chain as each label after its length, ended by a zero byte, in 255 bytes. */
const MAX_WIRE = 254
/** Spaces the protocol never sells or issues. A label before the `@` may be one of these words. */
const RESERVED_SPACES: ReadonlySet<string> = new Set(['example', 'test', 'local'])
const LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/
const PUNYCODE = 'xn--'

function checkLabel (label: string): void {
  if (label === '') throw new NotASpacesName('empty-label', 'a part of the name is empty')
  // A name is never case-folded: `Alice@bitcoin` is not `alice@bitcoin`.
  if (/[A-Z]/.test(label)) throw new NotASpacesName('upper-case', `${label} has a capital letter`)
  if (label.length > MAX_LABEL) throw new NotASpacesName('label-too-long', `${label} is longer than ${String(MAX_LABEL)} characters`)
  if (!LABEL.test(label)) throw new NotASpacesName('label-characters', `${label} is not letters, digits and inner hyphens`)
  const rest = label.startsWith(PUNYCODE) ? label.slice(PUNYCODE.length) : label
  if (rest === '' || rest.startsWith('-') || rest.includes('--')) throw new NotASpacesName('label-hyphens', `${label} has two hyphens in a row`)
}

/** `text` when it is a Spaces name (`alice@bitcoin`, `sub.alice@bitcoin`, `@bitcoin`); throws `NotASpacesName` when it is not. */
export function spacesName (text: string): string {
  const at = text.indexOf('@')
  if (at === -1) throw new NotASpacesName('no-at', 'a Spaces name is written with an @')
  if (text.includes('@', at + 1)) throw new NotASpacesName('too-many-ats', 'a Spaces name has one @')
  const space = text.slice(at + 1)
  const labels = at === 0 ? [] : text.slice(0, at).split('.')
  for (const label of [...labels, space]) checkLabel(label)
  if (RESERVED_SPACES.has(space)) throw new NotASpacesName('reserved-space', `@${space} is reserved and belongs to no one`)
  if ([...labels, space].reduce((used, label) => used + 1 + label.length, 0) > MAX_WIRE) throw new NotASpacesName('too-long', 'the name is too long')
  return text
}

/** The Spaces name `host` stands for; throws `NotASpacesName` when it stands for none. */
export function spacesNameFromHost (host: string): string {
  const written = writtenOfHost(host, SPACES_NAMESPACE)
  if (written === undefined) throw new NotASpacesName('no-at', `${host} stands for no Spaces name`)
  return spacesName(written)
}
