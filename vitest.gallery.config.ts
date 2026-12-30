import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    api: { allowWrite: true }, // Save the story pictures.
    projects: ['phone', 'laptop'].map(name => ({
      // Storybook sets the viewport again before each story. Use the same presets as its toolbar.
      plugins: [
        storybookTest({ initialGlobals: { viewport: { value: name } } })
      ],
      test: {
        name,
        browser: {
          enabled: true,
          headless: true,
          provider: playwright(),
          instances: [{ browser: 'chromium' }]
        }
      }
    }))
  }
})
