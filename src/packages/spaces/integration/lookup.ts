// A Spaces name looked up through `fabric-web`: the relays send a name's records with their proof, the proof is checked in this page, and what it is checked against (the
// roots of the chain) is taken only from relays whose keys are pinned, when most of them agree. Rationale: ../DESIGN.md.
import { recordsIn } from './answer.js'
import type { SpacesRecord } from './answer.js'

/** What the lookup reads of a verified zone. */
export interface Zone { toJson: () => unknown }

/** What the lookup uses of `Fabric`, so a test brings its own. */
export interface FabricClient {
  readonly resolve: (name: string) => Promise<Zone | null>
  readonly refreshSemiTrusted: () => Promise<{ readonly quorumMet: boolean, readonly trustId: string | null }>
  /** `unverified` for a zone checked against a root the pinned relays did not agree on. */
  readonly badge: (zone: Zone) => string
}

/** How long the agreed roots are used before the relays are asked again: a new block brings a new one about every ten minutes. */
export const ROOTS_MS = 30 * 60 * 1000
/** How long an answer is given again: every connection a page opens asks for its name. */
export const ANSWER_MS = 60 * 1000
export const MAX_ANSWERS = 256

/** A lookup that ended without an answer, in words the person can read. */
export class LookupFailed extends Error {}

export interface SpacesLookupOptions {
  /** Makes the client, once, when the first name is asked for: it loads the WebAssembly. A failure is tried again by the next name. */
  readonly client: () => Promise<FabricClient>
  readonly now?: () => number
}

export type SpacesLookup = (name: string) => Promise<readonly SpacesRecord[]>

/** How the verifier says that the relays' proof holds no such space: `fabric-web` throws it once every relay's proof held none, where it answers null for a name of a real space. */
const NO_SUCH_SPACE = /\bspace \S+ not found in proof\b/u

const wordsOf = (error: unknown): string => error instanceof Error ? error.message : String(error)

/** Looks up the records of a name that Orivon opens; none when the name does not exist or holds none. Two asks for one name share a lookup. */
export function createSpacesLookup (options: SpacesLookupOptions): SpacesLookup {
  const now = options.now ?? Date.now
  let client: Promise<FabricClient> | undefined
  let roots: { readonly settled: Promise<void>, readonly at: number } | undefined
  const answers = new Map<string, { readonly records: Promise<readonly SpacesRecord[]>, readonly at: number }>()

  const ready = async (): Promise<FabricClient> => {
    client ??= options.client().catch((error: unknown) => {
      client = undefined
      throw new LookupFailed(`the Spaces verifier did not start: ${wordsOf(error)}`)
    })
    return await client
  }

  const agree = async (fabric: FabricClient): Promise<void> => {
    let agreed: Awaited<ReturnType<FabricClient['refreshSemiTrusted']>>
    try {
      agreed = await fabric.refreshSemiTrusted()
    } catch (error) {
      throw new LookupFailed(`the Spaces relays could not be read: ${wordsOf(error)}`)
    }
    if (agreed.quorumMet) return
    // Roots agreed on earlier still say what was true then; the next name asks the relays again.
    roots = undefined
    if (agreed.trustId === null) throw new LookupFailed('too few of the Spaces relays answered or agreed')
  }

  async function read (name: string): Promise<readonly SpacesRecord[]> {
    const fabric = await ready()
    if (roots === undefined || now() - roots.at >= ROOTS_MS) {
      const settled = agree(fabric)
      roots = { settled, at: now() }
      settled.catch(() => { if (roots?.settled === settled) roots = undefined })
    }
    await roots.settled
    let zone: Zone | null
    try {
      zone = await fabric.resolve(name)
    } catch (error) {
      if (NO_SUCH_SPACE.test(wordsOf(error))) return []
      throw new LookupFailed(`${name} could not be checked: ${wordsOf(error)}`)
    }
    if (zone === null) return []
    if (fabric.badge(zone) === 'unverified') throw new LookupFailed(`the relays did not agree on what ${name} was checked against`)
    return recordsIn((zone.toJson() as { readonly records?: unknown } | null)?.records)
  }

  return async (name) => {
    const held = answers.get(name)
    if (held !== undefined && now() - held.at < ANSWER_MS) return await held.records
    const records = read(name)
    answers.delete(name)
    answers.set(name, { records, at: now() })
    // A failure is not an answer: the next ask looks again.
    records.catch(() => { if (answers.get(name)?.records === records) answers.delete(name) })
    while (answers.size > MAX_ANSWERS) answers.delete(answers.keys().next().value as string)
    return await records
  }
}
