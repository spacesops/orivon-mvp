// The connection a tab's address may show a mark for. It is computed on every push from the page's real URL,
// so a redirect or a back navigation can never leave a stale lock.
import { ADDRESSES } from '../../../protocols/address.js'
import { connectionOf } from '../../browsing/connection.js'
import { loadFailed } from '../load-failure.js'
import { appTabViews } from '../tab-partition.js'
import type { TabSignal } from '../tab-signals.js'

/** The plain http address of a name written with an `@`: its page came from the server its owner chose, over a connection nothing protects. */
function plainWrittenName (url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === 'http:' && ADDRESSES.writtenName(hostname) !== undefined
  } catch {
    return false
  }
}

/** The host belongs to a protocol the verifier serves: a name, or an address's gateway endpoint. */
function servedByGateway (url: string): boolean {
  try {
    const { hostname } = new URL(url)
    return ADDRESSES.servedName(hostname) !== undefined || ADDRESSES.schemeEndpoint(hostname) !== undefined
  } catch {
    return false
  }
}

export const connectionSignal: TabSignal = {
  name: 'connection',
  state: (record, wc) => {
    const url = wc?.getURL() ?? ''
    const plain = plainWrittenName(url)
    return {
      connection: connectionOf({
        url,
        // The bar writes such a name with no scheme, which is not another address than the one loaded.
        displayUrl: plain ? url : ADDRESSES.displayUrl(url),
        appTab: appTabViews.has(record.view),
        internal: record.internalPage != null,
        served: !plain && servedByGateway(url),
        failed: loadFailed(wc)
      })
    }
  }
}
