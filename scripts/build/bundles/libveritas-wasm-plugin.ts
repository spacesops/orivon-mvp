// `@spacesprotocol/libveritas` looks for its WebAssembly beside its own module when it is given none, which the bundler would inline as base64. A page script starts it with the
// `.wasm` file the package carries (`src/packages/spaces/integration/host.ts`), so the script holds no copy and that way in is taken out.
import type { Plugin } from 'vite'

/** The glue's fallback when it is given no module. */
export const VERITAS_FALLBACK = "module_or_path = new URL('libveritas_bg.wasm', import.meta.url);"

const GLUE_FILE = /\/node_modules\/@spacesprotocol\/libveritas\/libveritas\.js$/u

export function libveritasWasmFile (): Plugin {
  return {
    name: 'orivon:libveritas-wasm-file',
    enforce: 'pre',
    transform (code, id) {
      if (!GLUE_FILE.test(id.replaceAll('\\', '/'))) return null
      const uses = code.split(VERITAS_FALLBACK).length - 1
      if (uses !== 1) throw new Error(`${id} must name its own .wasm exactly once, not ${String(uses)} times`)
      return { code: code.replace(VERITAS_FALLBACK, "throw new Error('the Spaces verifier was not given its WebAssembly');"), map: null }
    }
  }
}
