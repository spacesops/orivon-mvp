// How the Spaces package declares itself: one `name-resolution` integration in the manifest of a site, as any site that resolves a namespace declares itself. It runs as a
// hidden page because it asks the Spaces relays itself, and a Worker holds no network access. Imported by the build (which writes the manifest) and by the script.
import type { NameResolutionIntegration } from '../../../contracts/index.js'

/** The package, as its manifest names it. */
export const SPACES_PACKAGE = 'orivon.spaces'
export const SPACES_VERSION = '1.0.0'
export const SPACES_TITLE = 'Spaces names'
export const SPACES_SUMMARY = 'Opens Spaces names such as alice@bitcoin at the web server their owner chose.'

export const SPACES_DECLARATION_ID = 'spaces'
/** What the person reads for the resolver, on its row. */
export const SPACES_NAME = 'Spaces Protocol'
/** Where the names are served from. No name is written with it: the internet's root zone does not hold it, while `.space`, the obvious one, is a real top-level domain. */
export const SPACES_NAMESPACE = '.spaces'
export const SPACES_ENTRY = 'host.html'
export const SPACES_SCRIPT_PATH = '/host.js'
/** The verifier's WebAssembly, as the npm package ships it, served beside the script. */
export const SPACES_WASM_PATH = '/libveritas_bg.wasm'
export const SPACES_ICON = 'icon.svg'

/** The code the page answers: the one whose records may be the address of a server. */
export const NAMES_CODE = 'NAMES_0_3'

/** The hosts of the four relays the Spaces project runs, whose keys `fabric-web` pins. The declaration names them, so the broker holds the page to them. */
export const SPACES_RELAY_HOSTS = [
  'relay-cosmos.spacesprotocol.org',
  'relay-atlas.spacesprotocol.org',
  'relay-orion.spacesprotocol.org',
  'relay-pulsar.spacesprotocol.org'
] as const

export const SPACES_DECLARATION: NameResolutionIntegration = {
  type: 'name-resolution',
  id: SPACES_DECLARATION_ID,
  name: SPACES_NAME,
  hosting: 'page',
  entry: SPACES_ENTRY,
  icon: SPACES_ICON,
  namespaces: [SPACES_NAMESPACE],
  codes: [NAMES_CODE],
  writtenWith: '@',
  capabilities: { net: { https: { connect: SPACES_RELAY_HOSTS.map((host) => `${host}:443`) } } }
}

/** The manifest of the site: `assets` lists every file but the entry and the manifest, as a site's does. */
export function spacesManifest (paths: readonly string[]): string {
  return JSON.stringify({
    orivonApiVersion: 0,
    id: SPACES_PACKAGE,
    name: SPACES_TITLE,
    version: SPACES_VERSION,
    entry: SPACES_ENTRY,
    assets: paths.filter((path) => path !== SPACES_ENTRY),
    capabilities: {},
    package: { summary: SPACES_SUMMARY },
    integrations: [SPACES_DECLARATION]
  }, null, 2)
}
