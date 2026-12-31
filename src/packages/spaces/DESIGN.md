# Design notes: Spaces package

Why the code here has its shape. Read it only when changing one of these decisions; [README.md](README.md) is the map.

**The roots come from relays whose keys are pinned.** A relay sends a record with a proof against a root of the chain, and the page cannot read the chain. `fabric-web` ships the keys of four relays; a root counts once most of them (three of four) signed it. An answer checked against any other root is refused, never shown with a warning. The roots are asked for again every half hour, and roots agreed on earlier stay in use while the relays cannot agree, because what they said then is still true of that block.

**The answer says `proven: false`.** The proof is checked, but the root it leads to rests on the word of four relays run by one project, not on a chain this computer followed.

**Only the pinned relays are asked.** `fabric-web` asks each relay for more relays and then tries those. The declaration lets the page reach four hosts, so every other request would be refused after a wait. `relay-fetch.ts` answers the list of peers as empty.

**A space the proof does not hold is a name with no address.** For a name of a real space that nobody was issued, `fabric-web` answers null. For a space that does not exist it throws, with words the lookup recognises (`NO_SUCH_SPACE`), after every relay's proof held none. Both open the page that says nothing is there. If a new version words the error otherwise, such a name opens the page that says it could not be checked, and the offline spec fails.

**The WebAssembly is a file of the package.** Left to itself, `libveritas` looks for it beside its own module, which the bundler would inline as base64. The build takes that way out (`scripts/build/bundles/libveritas-wasm-plugin.ts`) and `host.ts` starts the verifier with the file.

**Names it does not open.** Numeric names (`#12-12-0`) and names with `user:pass@` in front have no form as a host here. An `xn--` space is a valid name to `name.ts`, but the browser refuses it before it asks, because a host with that label is read as an internationalised name.
