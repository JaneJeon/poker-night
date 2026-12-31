import { defineConfig, devices } from '@playwright/test'
import { appPort, partsPort } from './test/ports.ts'
// An iPhone 17 and a MacBook Air, with what their browsers leave of the screen.
const phone = {
  viewport: { width: 402, height: 681 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true
}
const laptop = { viewport: { width: 1470, height: 800 }, deviceScaleFactor: 1 }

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
    baseURL: `http://localhost:${appPort}`,
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  // The CI selection check also lists tests without a project tag.
  projects:
    process.env.PLAYWRIGHT_DISCOVER_ALL === '1'
      ? [{ name: 'all' }]
      : [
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
          },
          // The only one of the three that a test can drag a finger in.
          {
            name: 'finger',
            grep: /@finger/,
            use: { ...devices['Desktop Chrome'], ...phone }
          }
        ],
  // The app as it ships: what `npm run build` made, served the way the host serves it.
  webServer: [
    {
      command: 'npm start',
      url: `http://localhost:${appPort}/`,
      env: {
        TABLE_KEY: 'dev',
        PORT: String(appPort),
        RAILWAY_ENVIRONMENT_ID: 'test'
      }
    },
    // The parts page isn't in a build (e2e/things.spec.ts). A dev server that runs already doesn't get in the way.
    {
      command: `npm run dev:client -- --port ${partsPort} --strictPort --bypass-lock`,
      url: `http://localhost:${partsPort}/part`,
      env: { PORT: String(appPort) }
    }
  ]
})
