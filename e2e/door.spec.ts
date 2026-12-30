// A room's door with a real keyboard: Korean is put together letter by letter, and on a phone the keyboard takes half the screen.
import { expect, test, type Page } from '@playwright/test'
import { moments } from './moments.ts'

const door = moments.find(m => m.name === 'A link before you sit down')!
const PHONE_WITH_KEYBOARD_UP = { width: 402, height: 350 }

async function openDoor(page: Page) {
  const said: { t: string; name?: string }[] = []
  await page.routeWebSocket(/\/ws\//, ws => {
    ws.onMessage(text => {
      const message = JSON.parse(String(text)) as { t: string }
      if (message.t === 'hi') ws.send('{"hi":1}')
      else said.push(message)
    })
    ws.send(JSON.stringify(door.view))
  })
  await page.goto('/t/dev?lang=ko')
  return {
    said,
    field: page.getByRole('textbox', { name: '이름' }),
    sitDown: page.getByRole('button', { name: '들어가기' })
  }
}

test(
  'the field and the button are both in view while the keyboard is up',
  { tag: ['@phone', '@finger'] },
  async ({ page }) => {
    const { field, sitDown } = await openDoor(page)
    await field.focus()
    await page.setViewportSize(PHONE_WITH_KEYBOARD_UP)
    await expect(field).toBeInViewport({ ratio: 1 })
    await expect(sitDown).toBeInViewport({ ratio: 1 })
    await sitDown.click() // without a name
    await expect(page.getByRole('alert')).toHaveText('이름을 적어 주세요.')
    await expect(field).toBeInViewport({ ratio: 1 })
    await expect(sitDown).toBeInViewport({ ratio: 1 })
  }
)

test(
  'press.down-at-once-and-until-done: a Korean name goes in whole, once, and the button stays down until there is an answer',
  { tag: '@finger' },
  async ({ page }) => {
    const { said, field, sitDown } = await openDoor(page)
    const keyboard = await page.context().newCDPSession(page)
    const compose = (text: string) =>
      keyboard.send('Input.imeSetComposition', {
        text,
        selectionStart: text.length,
        selectionEnd: text.length
      })
    await field.focus()
    await compose('어')
    await compose('엄')
    await keyboard.send('Input.insertText', { text: '엄' })
    await compose('ㅁ')
    await compose('마')
    await expect(field).toHaveValue('엄마')
    expect(said).toEqual([])
    await sitDown.click() // the last letter is still being put together
    await expect(sitDown).toHaveAttribute('data-pending')
    await page.keyboard.press('Enter')
    await expect.poll(() => said).toMatchObject([{ t: 'sit', name: '엄마' }])
  }
)

test(
  'the keyboard’s own "go" sits you down as the button does',
  { tag: ['@phone', '@laptop', '@finger'] },
  async ({ page }) => {
    const { said, field, sitDown } = await openDoor(page)
    await field.fill('엄마')
    await field.press('Enter')
    await expect(sitDown).toHaveAttribute('data-pending')
    await field.press('Enter')
    await expect.poll(() => said).toMatchObject([{ t: 'sit', name: '엄마' }])
  }
)
