// The Spaces package as the build reads it to make its site: the hidden page and the icon, the script bundled from its source, the verifier's WebAssembly as the npm package
// ships it, and the manifest that declares the resolver. Read without Electron (`../../main/preinstalled/README.md` says what the build checks), so it imports nothing of `main/`.
import type { PacketContent } from '../../main/shipped-bundle/packet.js'
import { SPACES_ENTRY, SPACES_ICON, SPACES_SCRIPT_PATH, SPACES_WASM_PATH, spacesManifest } from './integration/declaration.js'
import { SPACES_ICON_FILE, SPACES_PAGE } from './integration/pages.js'

export const packet: PacketContent = {
  pages: { [`/${SPACES_ENTRY}`]: SPACES_PAGE, [`/${SPACES_ICON}`]: SPACES_ICON_FILE },
  scripts: { [SPACES_SCRIPT_PATH]: 'src/packages/spaces/integration/host.ts' },
  files: { [SPACES_WASM_PATH]: 'node_modules/@spacesprotocol/libveritas/libveritas_bg.wasm' },
  manifest: spacesManifest
}
