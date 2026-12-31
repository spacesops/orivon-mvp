# `src/packages/spaces/integration/`: the Spaces resolver

**What lives here.** The script of a hidden page that may reach the four Spaces relays and nothing else. It only reads: no key, no signing, no publishing.

| File | What it is |
|---|---|
| `declaration.ts` | The `name-resolution` declaration, the relays' hosts and the manifest of the site |
| `host.ts`, `pages.ts` | The script that starts the verifier and provides `NAMES_0_3` through `window.orivonIntegration`; the page and the icon |
| `resolver.ts` | `NAMES_0_3` over the lookup below |
| `name.ts` | The rules of a Spaces name, and the name a host stands for |
| `lookup.ts` | One name through `fabric-web`: the agreed roots, the proof, the answers kept for a minute |
| `relay-fetch.ts` | The `fetch` the library is given, held to the pinned relays |
| `answer.ts` | The records of a name that Orivon opens, under the names `NAMES_0_3` has for them |

**The records.** Each value of a record with one of these keys is answered, in order; any other record is left out. A Spaces key holds lower-case letters, digits and hyphens only.

| Spaces key | Spaces record type | Answered as |
|---|---|---|
| `ipv4`, `ipv6` | `addr` | the same: `{ "type": "addr", "key": "ipv4", "value": ["68.183.128.132"] }` |
| `ipfs`, `bzz`, `arw`, `magnet`, `ethfs`, `web3`, `https`, `http`, `ddoc` | `txt` or `addr` | the same, which the browser reads as a `.eth` name's `content.ipfs`, `content.bzz` and so on (`web3` as `contentcontract`): `{ "type": "txt", "key": "ipfs", "value": ["ipfs://bafy..."] }` |
| `contenthash` | `blob` of the bytes, or `txt` of `0x` and the bytes in hexadecimal | `contentHash` |

**Not tied to Electron.** Durable. **What it must never import.** `electron`, `node:*`, `src/main/` or another package.
