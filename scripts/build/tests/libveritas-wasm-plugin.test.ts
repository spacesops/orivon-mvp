import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { libveritasWasmFile, VERITAS_FALLBACK } from '../bundles/libveritas-wasm-plugin.js'

const { transform } = libveritasWasmFile() as unknown as { transform: (code: string, id: string) => { code: string } | null }
const GLUE = resolve(import.meta.dirname, '../../../node_modules/@spacesprotocol/libveritas/libveritas.js')

it('the glue as it is published loses its search for a WebAssembly file, and says so when it is started with none', () => {
  const glue = readFileSync(GLUE, 'utf8')
  const code = transform(glue, GLUE)?.code ?? ''
  expect(code).not.toContain('libveritas_bg.wasm')
  expect(code).toContain('was not given its WebAssembly')
})

it('a glue that searches in another way, or twice, fails the build', () => {
  for (const code of ['', VERITAS_FALLBACK + VERITAS_FALLBACK]) expect(() => transform(code, '/a/node_modules/@spacesprotocol/libveritas/libveritas.js')).toThrow('exactly once')
})

it('every other module is left as it is, and a Windows path is read as any other', () => {
  expect(transform(VERITAS_FALLBACK, '/a/src/other.js')).toBeNull()
  expect(transform(VERITAS_FALLBACK, 'C:\\a\\node_modules\\@spacesprotocol\\libveritas\\libveritas.js')).not.toBeNull()
})
