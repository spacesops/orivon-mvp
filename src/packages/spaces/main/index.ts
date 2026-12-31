// The one door core uses to reach the Spaces package: the listing that names it among the packages this build pre-installs (`../../preinstalled.ts`). Nothing else under
// src/packages/spaces/ is imported from outside it. Tied to Electron only through the listing's types.
import type { PacketListing } from '../../../main/shipped-bundle/packet.js'
import { SPACES_DECLARATION_ID } from '../integration/declaration.js'

/** The site the package is published as: 'Add from a site...' takes this name, and the integration is added from the origin it names. */
export const SPACES_ADDRESS = 'spaces.orivon.eth'

export const SPACES_PACKET: PacketListing = {
  name: 'spaces',
  address: SPACES_ADDRESS,
  ids: [SPACES_DECLARATION_ID],
  publisher: { kind: 'owner', owner: '0x0c8b0442753e888b6261bc94a02cefed4c56b90c' }
}
