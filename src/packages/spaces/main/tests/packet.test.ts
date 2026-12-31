import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_SEMI_TRUSTED } from '@spacesprotocol/fabric-web'
import { describe, expect, it } from 'vitest'
import { ROOT } from '../../../tests/privilege-scan.js'
import { NAMES_CODE, SPACES_DECLARATION, SPACES_DECLARATION_ID, SPACES_ENTRY, SPACES_ICON, SPACES_NAMESPACE, SPACES_PACKAGE, SPACES_RELAY_HOSTS, SPACES_SCRIPT_PATH, SPACES_WASM_PATH } from '../../integration/declaration.js'
import { packet } from '../../packet.js'
import { SPACES_PACKET } from '../index.js'

const paths = [...Object.keys(packet.pages), SPACES_SCRIPT_PATH, SPACES_WASM_PATH].map((path) => path.slice(1))
const manifest = JSON.parse(packet.manifest(paths)) as { id: string, entry: string, assets: string[], capabilities: unknown, integrations: unknown[] }

describe('the Spaces packet', () => {
  it('is the package orivon.spaces at spaces.orivon.eth, and declares the id its listing names', () => {
    expect(SPACES_PACKET).toMatchObject({ name: 'spaces', address: 'spaces.orivon.eth', ids: [SPACES_DECLARATION_ID], publisher: { kind: 'owner' } })
    expect(manifest.id).toBe(SPACES_PACKAGE)
    expect(manifest.integrations).toEqual([JSON.parse(JSON.stringify(SPACES_DECLARATION))])
    expect(manifest.capabilities).toEqual({})
  })

  it('declares a name resolver whose names are written with an @ and answered with the address of a server', () => {
    expect(SPACES_DECLARATION).toMatchObject({ type: 'name-resolution', hosting: 'page', namespaces: [SPACES_NAMESPACE], codes: [NAMES_CODE], writtenWith: '@' })
    expect(SPACES_DECLARATION.uses).toBeUndefined()
  })

  it('may reach the relays whose keys the library pins, on port 443, and nothing else', () => {
    expect(SPACES_DECLARATION.capabilities).toEqual({ net: { https: { connect: SPACES_RELAY_HOSTS.map((host) => `${host}:443`) } } })
    expect(DEFAULT_SEMI_TRUSTED.map((relay) => new URL((relay as { url: string }).url).host).sort()).toEqual([...SPACES_RELAY_HOSTS].sort())
  })

  it('holds its page, its icon, its script and the verifier\'s WebAssembly, from files that exist', () => {
    expect(manifest.entry).toBe(SPACES_ENTRY)
    expect([...manifest.assets].sort()).toEqual([SPACES_ICON, SPACES_SCRIPT_PATH.slice(1), SPACES_WASM_PATH.slice(1)].sort())
    expect(existsSync(join(ROOT, packet.scripts[SPACES_SCRIPT_PATH] as string))).toBe(true)
    expect(existsSync(join(ROOT, packet.files?.[SPACES_WASM_PATH] as string))).toBe(true)
  })
})
