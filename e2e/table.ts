import type { Page } from '@playwright/test'

// Puts one person at a table that isn't there: the page thinks it talks to the server, and all it ever hears is this one view.
export async function seat(page: Page, view: unknown) {
  await page.routeWebSocket(/\/ws\//, ws => {
    ws.onMessage(said => {
      if (String(said).includes('"hi"')) ws.send('{"hi":1}')
    })
    setTimeout(() => ws.send(JSON.stringify(view)), 20)
  })
}
