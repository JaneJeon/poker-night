// Before the tests: the page the servers hand out, made from what's here now.
import { execFileSync } from 'node:child_process'

export default function build() {
  // Vitest sets NODE_ENV to test, and a build for that still has the parts page in it.
  const env = { ...process.env, NODE_ENV: 'production' }
  execFileSync('npm', ['run', 'build'], { env })
}
