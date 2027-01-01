import { resolve } from 'node:path'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import { viewports } from './.storybook/viewports.ts'

export default defineConfig({
  test: {
    api: { allowWrite: true }, // Save the story pictures.
    maxWorkers: 2,
    projects: Object.entries(viewports).map(([name, viewport]) => ({
      // A new story can introduce imports to an otherwise unchanged lockfile.
      // Discover them before the first browser test, not during its render.
      optimizeDeps: {
        entries: ['src/app/**/*.stories.tsx', '.storybook/preview.tsx'],
        force: true
      },
      define: {
        'import.meta.env.GALLERY_VIEWPORT': JSON.stringify(viewport),
        'import.meta.env.GALLERY_SCREENSHOTS': JSON.stringify(
          resolve('shots/gallery')
        )
      },
      // Storybook sets the viewport again before each story. Use the same presets as its toolbar.
      plugins: [
        storybookTest({ initialGlobals: { viewport: { value: name } } })
      ],
      test: {
        name,
        browser: {
          enabled: true,
          headless: true,
          provider: playwright({
            contextOptions: {
              deviceScaleFactor: 1,
              locale: 'en-US',
              reducedMotion: 'no-preference',
              timezoneId: 'UTC'
            }
          }),
          instances: [{ browser: 'chromium' }]
        }
      }
    }))
  }
})
