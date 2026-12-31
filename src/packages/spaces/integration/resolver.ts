// `NAMES_0_3` for the Spaces names: the host the browser asks about is turned back into the name it stands for, and answered with the addresses of its server.
import type { IntegrationCallContext } from '../../../contracts/index.js'
import { answerOf } from './answer.js'
import type { SpacesAnswer } from './answer.js'
import type { SpacesLookup } from './lookup.js'
import { NotASpacesName, spacesNameFromHost } from './name.js'

export interface SpacesNamesOptions {
  /** An error the browser reads as a refusal of what was asked (`orivonIntegration.refusal`). */
  readonly refusal: (reason: string) => Error
  /** An error that ends the call `unavailable` and shows these words (`orivonIntegration.unavailable`). */
  readonly unavailable: (words: string) => Error
  readonly lookup: SpacesLookup
}

/** A type, so it is one of the implementations `provide` takes. */
export type SpacesNames = { readonly resolve: (context: IntegrationCallContext, name: unknown) => Promise<SpacesAnswer> }

/** A host as the standard takes one. Anything else is no name at all. */
const HOST_NAME = /^[a-z0-9.-]{1,253}$/

/** `promise`, or a rejection when `signal` ends first: `fabric-web` takes no signal, so a lookup nobody waits for runs to its end and is kept for the next ask. */
async function until<T> (promise: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted()
  return await new Promise<T>((resolve, reject) => {
    const stop = (): void => { reject(signal.reason) }
    signal.addEventListener('abort', stop, { once: true })
    promise.then(resolve, reject).finally(() => { signal.removeEventListener('abort', stop) })
  })
}

export function createSpacesNames (options: SpacesNamesOptions): SpacesNames {
  return {
    async resolve (context, host) {
      if (typeof host !== 'string' || !HOST_NAME.test(host)) throw options.refusal('not a name')
      let name: string
      try {
        name = spacesNameFromHost(host)
      } catch (error) {
        // A host no Spaces name opens at, or a name the protocol never issues, is a name nobody holds.
        if (error instanceof NotASpacesName) return answerOf([])
        throw error
      }
      try {
        context.progress(`Asking the Spaces relays about ${name}`)
        return answerOf(await until(options.lookup(name), context.signal))
      } catch (error) {
        if (context.signal.aborted) throw options.unavailable(`${name} could not be checked in time.`)
        throw options.unavailable(error instanceof Error ? error.message : String(error))
      }
    }
  }
}
