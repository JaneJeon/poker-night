import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    globalSetup: 'test/build.ts',
    testTimeout: 60_000, // some of the rules are tried on every hand there is
    // Every rule has a test, and stays that way.
    coverage: {
      provider: 'istanbul',
      include: ['src/engine.ts'],
      thresholds: { statements: 99, branches: 95, functions: 100, lines: 99 }
    }
  }
})
