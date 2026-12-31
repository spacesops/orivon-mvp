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
| `answer.ts` | The IPv4 addresses of a name's records, and the answer that carries them |

**The record.** `{ "type": "addr", "key": "ipv4", "value": ["68.183.128.132"] }`. Each value that is an IPv4 address is used, in order; any other record is left out.

**Not tied to Electron.** Durable. **What it must never import.** `electron`, `node:*`, `src/main/` or another package.
