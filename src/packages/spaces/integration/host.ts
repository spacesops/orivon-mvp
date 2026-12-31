// The hidden page's script: it answers `NAMES_0_3` for the Spaces names through `fabric-web`, whose WebAssembly is the file the package carries.
import { DEFAULT_SEMI_TRUSTED, Fabric } from '@spacesprotocol/fabric-web'
import startVerifier from '@spacesprotocol/libveritas'
import type { OrivonIntegrationHost } from '../../../contracts/index.js'
import { NAMES_CODE, SPACES_RELAY_HOSTS, SPACES_WASM_PATH } from './declaration.js'
import { createSpacesLookup } from './lookup.js'
import type { FabricClient } from './lookup.js'
import { relayFetch } from './relay-fetch.js'
import { createSpacesNames } from './resolver.js'

const surface = (window as unknown as { orivonIntegration?: OrivonIntegrationHost }).orivonIntegration
if (surface === undefined) throw new Error('this page is run by the browser as an integration')

// `fabric-web` calls the page's own `fetch` by its global name and takes none of its own.
const own = globalThis.fetch.bind(globalThis)
globalThis.fetch = relayFetch(async (input, init) => await own(input, init)) as typeof globalThis.fetch

async function client (): Promise<FabricClient> {
  const file = await own(SPACES_WASM_PATH)
  if (!file.ok) throw new Error(`its file answered ${String(file.status)}`)
  // Before the client is made: left to itself the library looks for the file beside a module, and this script is none.
  await startVerifier({ module_or_path: await file.arrayBuffer() })
  const fabric = new Fabric({
    seeds: SPACES_RELAY_HOSTS.map((host) => `https://${host}`),
    semiTrusted: { relays: DEFAULT_SEMI_TRUSTED, quorum: 'majority' }
  })
  return fabric as unknown as FabricClient
}

surface.provide(NAMES_CODE, createSpacesNames({
  refusal: (reason) => surface.refusal(reason),
  unavailable: (words) => surface.unavailable(words),
  lookup: createSpacesLookup({ client })
}))
