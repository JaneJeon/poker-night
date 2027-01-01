import { defineMain } from '@storybook/react-vite/node'

export default defineMain({
  framework: '@storybook/react-vite',
  stories: ['../src/app/**/*.stories.tsx'],
  addons: ['@storybook/addon-vitest'],
  core: { disableTelemetry: true },
  viteFinal: (config, { configType }) => {
    // A newly added story can import additional packages with the same lockfile.
    // Rebuild the gallery optimizer on startup rather than reload the first story.
    if (configType === 'DEVELOPMENT')
      config.optimizeDeps = { ...config.optimizeDeps, force: true }
    return Promise.resolve(config)
  }
})
