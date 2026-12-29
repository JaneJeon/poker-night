import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Every rule has a test, and stays that way.
    coverage: {
      provider: 'istanbul',
      include: ['src/engine.ts'],
      thresholds: { statements: 99, branches: 95, functions: 100, lines: 99 }
    },
    projects: [
      {
        test: {
          name: 'rules',
          include: ['test/**/*.test.ts'],
          globalSetup: 'test/build.ts',
          testTimeout: 60_000 // some of the rules are tried on every hand there is
        }
      },
      {
        // Every story in the gallery, measured in a real browser. Its picture goes to shots/gallery.
        extends: './vite.config.ts',
        plugins: [storybookTest({ configDir: '.storybook' })],
        test: {
          name: 'gallery',
          api: { allowWrite: true }, // the pictures
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
            expect: {
              toMatchScreenshot: {
                resolveScreenshotPath: ({ arg, ext, root }) =>
                  `${root}/shots/gallery/${arg}${ext}`
              }
            }
          }
        }
      }
    ]
  }
})
