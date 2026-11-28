// prisma/seed-all.ts — single-command entry for `prisma db seed`.
//
// Why this file exists: Prisma spawns the `prisma.seed` string via
// execa.command(), which does NOT interpret shell operators —
// "tsx a.ts && tsx b.ts" runs only `a.ts` and passes "&& tsx b.ts" as
// extra argv (verified 2026-11-26: `echo A && echo B` printed
// "A && echo B" as one line). So the RBAC→demo chain lives here as
// sequential spawnSync calls instead of `&&`.
//
// Order matters: seed.ts creates the 7 RBAC roles (hard-fails unless
// Role count == 7), seed-demo.ts then creates demo users/cases that
// FK onto those roles.
import { spawnSync } from 'node:child_process'
import path from 'node:path'

// tsx launcher: .bin/tsx is a shell script on POSIX, a .cmd on Windows.
const tsx = path.join('node_modules', '.bin', 'tsx')
const opts = { stdio: 'inherit' as const, shell: process.platform === 'win32' }

const steps = ['prisma/seed.ts', 'prisma/seed-demo.ts']
for (const step of steps) {
  console.log(`\n=== seed-all: ${step} ===`)
  const r = spawnSync(tsx, [step], opts)
  if (r.status !== 0) {
    console.error(`seed-all: FAILED ${step} (exit ${r.status ?? 'signal ' + r.signal})`)
    process.exit(r.status ?? 1)
  }
}
console.log('\nseed-all: RBAC + demo seeds complete.')
