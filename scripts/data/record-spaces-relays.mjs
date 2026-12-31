// Writes `src/packages/spaces/e2e/relay-answers.json`: what the four pinned Spaces relays answer to the lookup of a space nobody holds, their signed roots included. The
// answers carry their own proof and no date, so a recording stays good until the relays' keys or the library's format change; run this by hand then, on the network.
//
//   node scripts/data/record-spaces-relays.mjs
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_SEMI_TRUSTED, Fabric } from '@spacesprotocol/fabric-web'

const NAME = '@nobody-holds-this-orivon-check'
const KEPT_HEADERS = /^(?:content-type|x-anchor-(?:root|height|sig|pubkey))$/u

const answers = {}
const own = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = new URL(input)
  if (url.pathname === '/peers') return new Response('[]', { headers: { 'content-type': 'application/json' } })
  const answer = await own(url, init)
  answers[`${init?.method ?? 'GET'} ${url.href}`] = {
    status: answer.status,
    headers: Object.fromEntries([...answer.headers].filter(([name]) => KEPT_HEADERS.test(name))),
    body: Buffer.from(await answer.clone().arrayBuffer()).toString('base64')
  }
  return answer
}

const fabric = new Fabric({ seeds: DEFAULT_SEMI_TRUSTED.map((relay) => relay.url), semiTrusted: { relays: DEFAULT_SEMI_TRUSTED, quorum: 'majority' } })
const agreed = await fabric.refreshSemiTrusted()
if (!agreed.quorumMet) throw new Error('too few relays agreed: record again')
const found = await fabric.resolve(NAME).then(() => 'an answer', (error) => String(error))
if (!found.includes(`space ${NAME} not found in proof`)) throw new Error(`the relays were to prove no ${NAME}, and gave ${found}`)
writeFileSync(join(import.meta.dirname, '../../src/packages/spaces/e2e/relay-answers.json'), `${JSON.stringify({ name: NAME, answers }, null, 1)}\n`)
