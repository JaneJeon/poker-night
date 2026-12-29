import { defineConfig, devices } from '@playwright/test'

const port = 3200
const phone = {
  viewport: { width: 440, height: 728 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true
}
const laptop = { viewport: { width: 1040, height: 728 }, deviceScaleFactor: 1 }

// Every browser on an iPhone is WebKit. The tag on a test says where it runs.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 3 : 1,
  reporter: process.env.CI
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'phone',
      grep: /@phone/,
      use: { ...devices['Desktop Safari'], ...phone }
    },
    {
      name: 'laptop',
      grep: /@laptop/,
      use: { ...devices['Desktop Safari'], ...laptop }
    },
    {
      name: 'firefox',
      grep: /@firefox/,
      use: { ...devices['Desktop Firefox'], ...laptop }
    }
  ],
  // The app as it ships: what `npm run build` made, served the way the host serves it.
  webServer: {
    command: 'npm start',
    url: `http://localhost:${port}/health`,
    env: { TABLE_KEY: 'dev', DATA_DIR: 'test-results/data', PORT: String(port) }
  }
})
