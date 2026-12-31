# `src/packages/spaces/`: the Spaces names package

**What it is.** The names of the Spaces Protocol (`alice@bitcoin`, `sub.alice@bitcoin`, `@bitcoin`) as one `name-resolution` integration of the package `orivon.spaces`, served at `https://spaces.orivon.eth` and added at the first start through the normal install. It answers `NAMES_0_3` with the server address or the content (IPFS, Swarm, a contenthash and the others) a name's records hold, and declares `writtenWith: '@'`, so the browser opens the name as it is written ([how](../../../docs/architecture/integrations.md)).

| Folder | What it is | Tied to Electron? |
|---|---|---|
| `integration/` | The declaration, the hidden page's script and the lookup ([`README.md`](integration/README.md)) | No |
| `packet.ts` | The package as the build reads it: the page, the icon, the script bundled from `integration/host.ts`, the verifier's WebAssembly, the manifest | No |
| `main/index.ts` | The door: `SPACES_PACKET`, the listing the build's list of packets carries | No |
| `e2e/` | The package against recorded relay answers (`relay-answers.json`, written by `scripts/data/record-spaces-relays.mjs`), and `retro@space` on the real network, which runs only when asked | - |

**What it may import.** `src/contracts/`, `@spacesprotocol/fabric-web`, `@spacesprotocol/libveritas` and its own files. **What it must never import.** Another package. **What core must never import** of it: anything but `main/index.ts`, which only `src/packages/preinstalled.ts` imports.

Why it is shaped so: [`DESIGN.md`](DESIGN.md).
