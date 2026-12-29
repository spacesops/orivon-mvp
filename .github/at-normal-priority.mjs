// Runs the command it is given at normal priority, which what the command starts inherits.
import { spawnSync } from 'node:child_process'
import { getPriority, setPriority } from 'node:os'
setPriority(0, 0)
console.log('priority', getPriority())
const { status } = spawnSync(process.argv[2], { shell: true, stdio: 'inherit' })
process.exit(status ?? 1)
