// The files of a site that offers one page-hosted name resolver that answers NAMES_0_3 with the address of a server, for a namespace a spec
// names (`*`, or a top-level domain the internet's DNS answers such as `.com`): a static table of names, each with the address of the server
// that should answer for it. A spec installs it from a fixture .eth name and places it above or below the engine row Chromium.
import { fileURLToPath } from 'node:url'
import { siteFiles } from '../site-files.mjs'

const ROOT = fileURLToPath(new URL('./files/', import.meta.url))

/**
 * @param {{ appId?: string, version?: string, addresses?: Record<string, string>, namespaces?: string[], title?: string, writtenWith?: string }} [options]
 *   `addresses`: the table, by full name (`www.example-web2.test`), each the address of the server that answers for it;
 *   `namespaces`: what the declaration claims, `*` unless a spec says otherwise;
 *   `title`: what the integration is called on the Integrations page, so two copies of the site installed from two addresses can be told apart
 *   `appId`: the id of the site's manifest, a package's `orivon.<folder>` for a spec that lists the site as one;
 *   `writtenWith`: `@` for a resolver whose names people write as `alice@bitcoin`; left out of the declaration otherwise
 * @returns {Record<string, string>} path (no leading slash) -> content
 */
export function web2ResolverFiles ({ appId = 'web2names.resolver.example', version = '1.0.0', addresses = {}, namespaces = ['*'], title = 'Web2 names', writtenWith } = {}) {
  const files = siteFiles(ROOT)
  const assets = [...Object.keys(files), 'records.js'].filter((path) => path !== 'index.html')
  return {
    ...files,
    'records.js': `window.fixtureAddresses = ${JSON.stringify(addresses)}`,
    '.well-known/orivon.json': JSON.stringify({
      orivonApiVersion: 0,
      id: appId,
      name: 'Web2 names',
      version,
      entry: 'index.html',
      assets,
      capabilities: {},
      integrations: [{ type: 'name-resolution', id: 'web2names', name: title, namespaces, codes: ['NAMES_0_3'], entry: 'index.html', ...(writtenWith === undefined ? {} : { writtenWith }) }]
    })
  }
}
