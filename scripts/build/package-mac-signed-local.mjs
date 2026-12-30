#!/usr/bin/env node
// Builds a signed, notarized macOS dmg using packaging/mac-signing.env (or the same variables in
// the shell). See packaging/mac-signing.env.example.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const envPath = join(root, 'packaging', 'mac-signing.env')

function loadEnvFile (path) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith('\'') && value.endsWith('\''))) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = value
  }
}

function fail (message) {
  console.error(message)
  process.exit(1)
}

if (process.platform !== 'darwin') {
  fail('Signed macOS packages are built on macOS only.')
}

loadEnvFile(envPath)

const notarizeKeys = ['APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID']
const missingNotarize = notarizeKeys.filter((key) => !process.env[key])
if (missingNotarize.length > 0) {
  fail(
    `Missing notarization env: ${missingNotarize.join(', ')}\n` +
    `Copy packaging/mac-signing.env.example to packaging/mac-signing.env and fill it in.`
  )
}

const hasP12 = Boolean(process.env.CSC_LINK && process.env.CSC_KEY_PASSWORD)
const hasName = Boolean(process.env.CSC_NAME)
if (!hasP12 && !hasName) {
  const found = spawnSync('security', ['find-identity', '-v', '-p', 'codesigning'], { encoding: 'utf8' })
  if (!/Developer ID Application/.test(found.stdout ?? '')) {
    fail(
      'No code-signing identity: set CSC_NAME or CSC_LINK in packaging/mac-signing.env, ' +
      'or install a Developer ID Application certificate in the login keychain.'
    )
  }
}

const appId = /^appId: (\S+)/m.exec(readFileSync(join(root, 'electron-builder.yml'), 'utf8'))?.[1]
console.error(`Building signed macOS packages for ${appId ?? '(unknown appId)'}…`)

const electronArgs = [
  'electron-builder',
  '--mac',
  '--publish', 'never',
  '-c.forceCodeSigning=true',
  ...process.argv.slice(2)
]

const steps = [
  ['node', ['scripts/build/fetch-bundled-extensions.mjs', '--required']],
  ['node', ['scripts/build/fetch-local-nodes.mjs', '--required']],
  ['node', ['scripts/build/build-ordinary.mjs']],
  ['npx', electronArgs]
]

for (const [cmd, args] of steps) {
  const result = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: process.env })
  if (result.status !== 0) process.exit(result.status ?? 1)
}