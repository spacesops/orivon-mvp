// What the front changes in a plain http exchange with the server of a name written with an `@` (`alice@place`). Chromium knows the page by a host a URL can hold
// (`alice--place.example`); its server knows only the name, so the request asks for the name in `Host`, and a redirect the server makes to a written name is turned back into
// the host that name opens at. Nothing else of either message changes. Pure over the address table it is handed.

import { ADDRESSES } from '../../protocols/address.js'
import type { ProtocolAddresses } from '../../protocols/address.js'
import type { NameStop } from '../../protocols/name-outcome.js'
import { FrontRefusal } from './front-refusal.js'

/** The part of the address table this reads. */
export type WrittenNames = Pick<ProtocolAddresses, 'writtenName' | 'hostOfWrittenName'>

/** An absolute or scheme-relative address whose authority is a written name: `http://alice@place/x`. A dot after the `@` makes it a host with userinfo, which is left as it is. */
const WRITTEN_ADDRESS = /^((?:https?:)?\/\/)([^\s@/?#]*@[^\s@/?#:.]+)((?::\d*)?(?:[/?#][\s\S]*)?)$/i

/** The `Host` of a request for `host` at `port`: the written name at the port plain http has, and `authority` for any other host or port. */
export function hostHeaderOf (host: string, port: number, authority: string, names: WrittenNames = ADDRESSES): string {
  return (port === 80 ? names.writtenName(host) : undefined) ?? authority
}

/** `location`, an answer's `Location`, with a written name turned into the host it opens at; any other value unchanged. Asked only of the answers of a written name's own server. */
export function redirectOf (location: string, names: WrittenNames = ADDRESSES): string {
  const match = WRITTEN_ADDRESS.exec(location.trim())
  if (match === null) return location
  const [, lead = '', name = '', rest = ''] = match
  const host = names.hostOfWrittenName(name)
  return host === undefined ? location : `${lead}${host}${rest}`
}

/** The titles of the page for a name whose lookup gave no address to open, as the verifier's own pages have them for an https address. */
export const NOTHING_HERE = 'Nothing here'
export const NOT_CHECKED = 'Cannot check this name right now'

/** The refusal shown for `written` when the chain ended with `reason` and no address: the verifier answers https alone, so its page for it cannot be shown at a plain http address. */
export function noPageRefusal (written: string, reason: NameStop): FrontRefusal {
  switch (reason) {
    case 'not-found':
    case 'invalid-name':
      return new FrontRefusal(404, `${written} opens no website: nobody holds this name, or its owner has not named a server for it.`, NOTHING_HERE)
    case 'stopped':
    case 'revoked':
      return new FrontRefusal(503, `The integration that looks up ${written} is not running. Open Integrations to see why.`, NOT_CHECKED)
    case 'unsupported':
      return new FrontRefusal(502, `${written} points to something Orivon cannot open.`, NOT_CHECKED)
    default:
      return new FrontRefusal(502, `Orivon could not find out where ${written} points, so it opened nothing. Try again in a moment.`, NOT_CHECKED)
  }
}
