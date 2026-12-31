// The page's `fetch` as `fabric-web` is given it. The library asks each relay for more relays and then tries those too; the declaration lets this page reach the four pinned
// ones alone, so every other would be a refused request. A relay's list of peers is answered here as empty, and a request to any other server is not made.
import { SPACES_RELAY_HOSTS } from './declaration.js'

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>

const RELAY_ORIGINS: ReadonlySet<string> = new Set(SPACES_RELAY_HOSTS.map((host) => `https://${host}`))
const PEERS_PATH = '/peers'

/** `fetch` held to the pinned relays. */
export function relayFetch (fetch: Fetch): Fetch {
  return async (input, init) => {
    const url = new URL(input)
    if (!RELAY_ORIGINS.has(url.origin)) throw new TypeError(`${url.origin} is not a relay this page asks`)
    if (url.pathname === PEERS_PATH) return new Response('[]', { headers: { 'content-type': 'application/json' } })
    return await fetch(input, init)
  }
}
