// The page of a tab of library.test.ts: starts one program after another, each in a folder of the site emptied first.
import { spawn } from 'child_process'
import { readdirSync, rmSync, writeFileSync } from 'fs'
import { constants } from 'os'

interface Run { readonly program: string, readonly args: readonly string[], readonly env: Readonly<Record<string, string>>, readonly beside: readonly string[], readonly limitMs: number }

async function run (test: Run): Promise<{ stdout: string, stderr: string, ms: number, error?: string }> {
  for (const name of readdirSync('.')) rmSync(name, { recursive: true, force: true })
  for (const path of test.beside) writeFileSync(path.slice(path.lastIndexOf('/') + 1), new Uint8Array(await (await fetch(path)).arrayBuffer()))
  const startedAt = performance.now()
  const child = spawn(test.program, [...test.args], { env: { ...process.env, ...test.env }, stdio: ['pipe', 'pipe', 'pipe'] })
  child.stdin.end()
  const out: Uint8Array[] = []
  let stderr = ''
  let error: string | undefined
  child.stdout.on('data', (chunk: Uint8Array) => { out.push(chunk) })
  child.stderr.setEncoding('utf8').on('data', (text: string) => { stderr += text })
  child.on('error', (reason: Error) => { error = reason.message })
  const late = setTimeout(() => { error = `still running after ${String(test.limitMs)} ms`; child.kill('SIGKILL') }, test.limitMs)
  await new Promise<void>((resolve) => { child.on('close', () => { resolve() }) })
  clearTimeout(late)
  const status = child.signalCode === null ? child.exitCode : 128 + constants.signals[child.signalCode]
  const stdout = await new Blob(out as BlobPart[]).text()
  return { stdout: `${stdout}exit ${String(status)}\n`, stderr: stderr.slice(0, 20_000), ms: Math.round(performance.now() - startedAt), ...(error === undefined ? {} : { error }) }
}
;(globalThis as unknown as { library: { run: typeof run } }).library = { run }
