import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'

for (const lang of ['en', 'ko']) {
  test(
    'paper.line-says: holdings, loans and results are visible in ' + lang,
    {
      tag: ['@phone', '@laptop']
    },
    async ({ page }) => {
      const table = E.newTable()
      E.sit(table, 'a', 'Alex')
      E.sit(table, 'b', 'Jamie')
      await page.routeWebSocket(/\/ws\//, ws => {
        ws.onMessage(text => {
          if (String(text).includes('"hi"')) ws.send('{"hi":1}')
        })
        ws.send(
          JSON.stringify({
            ...E.view(table, 'a', () => true),
            me: 'a',
            was: null,
            skipIn: {},
            deal: true
          })
        )
      })
      const menu = page.getByRole('button', {
        name: lang === 'en' ? 'Menu' : '메뉴'
      })
      const paper = page.locator('table.paper')
      const alex = paper
        .getByRole('row')
        .filter({ has: page.getByRole('rowheader', { name: /^Alex/ }) })
      const jamie = paper
        .getByRole('row')
        .filter({ has: page.getByRole('rowheader', { name: /^Jamie/ }) })
      const cells = (row: typeof alex) => row.getByRole('cell')
      await page.goto('/t/dev?lang=' + lang)
      await menu.click()
      await expect(paper.getByRole('columnheader')).toHaveText(
        lang === 'en'
          ? ['Player', 'Chips now', 'Won/lost']
          : ['이름', '지금 가진 칩', '딴/잃은 칩']
      )
      await expect(cells(alex)).toHaveText(['300', '0'])
      await expect(cells(jamie)).toHaveText(['300', '0'])

      E.deal(table, () => 0)
      await page.reload()
      await expect(paper).toBeVisible()
      await expect(cells(alex)).toHaveText(['299', '0'])
      await expect(cells(jamie)).toHaveText(['299', '0'])
      E.abandon(table)

      const winner = E.player(table, 'a')
      const loser = E.player(table, 'b')
      winner.has = E.plus(winner.has, loser.has)
      winner.chips = E.worth(winner.has)
      loser.has = [0, 0, 0]
      loser.chips = 0
      E.lend(table, 'a', 'b', [1, 0, 0])
      await page.reload()
      await expect(paper).toBeVisible()
      await expect(cells(alex)).toHaveText(['550', '+300'])
      await expect(cells(jamie)).toHaveText(['50', '−300'])
      await expect(alex).toContainText(
        lang === 'en' ? 'lent 50 to Jamie' : 'Jamie한테 50 빌려줬어요'
      )
      await expect(jamie).toContainText(
        lang === 'en' ? 'borrowed 50 from Alex' : 'Alex한테 50 빌렸어요'
      )

      E.leave(table, 'b')
      await page.reload()
      await expect(paper).toBeVisible()
      await expect(cells(jamie)).toHaveText(['—', '−300'])
      await expect(jamie).toContainText(
        lang === 'en' ? 'got up with 50' : '50 갖고 일어났어요'
      )
      E.sit(table, 'b2', 'Jamie')
      await page.reload()
      await expect(paper).toBeVisible()
      await expect(cells(jamie)).toHaveText(['50', '−300'])
      await expect(jamie).toContainText(
        lang === 'en' ? 'borrowed 50 from Alex' : 'Alex한테 50 빌렸어요'
      )
    }
  )
}

test(
  'practice scores keep the loan and both amounts after reload',
  {
    tag: ['@phone', '@laptop']
  },
  async ({ page }) => {
    await page.goto('/solo?lang=en')
    const menu = page.getByRole('button', { name: 'Menu' })
    const paper = page.locator('table.paper')
    await menu.click()
    await expect(paper.locator('tbody td')).toHaveText([
      '300',
      '0',
      '300',
      '0',
      '300',
      '0',
      '300',
      '0'
    ])

    const table = E.newTable()
    E.sit(table, 'me', '~me')
    for (let n = 0; n < 3; n++) E.sit(table, '~' + n, '~' + (n + 1))
    const winner = E.player(table, 'me')
    const loser = E.player(table, '~0')
    winner.has = E.plus(winner.has, loser.has)
    winner.chips = E.worth(winner.has)
    loser.has = [0, 0, 0]
    loser.chips = 0
    E.lend(table, 'me', '~0', [1, 0, 0])
    await page.evaluate(
      table =>
        localStorage.setItem(
          'react-solo',
          JSON.stringify({ table, wants: null })
        ),
      table
    )
    await page.reload()
    await expect(paper).toBeVisible()
    const winnerRow = paper.getByRole('row').filter({ hasText: /^You/ })
    const loserRow = paper
      .getByRole('row')
      .filter({ hasText: /borrowed 50 from You/ })
    await expect(winnerRow.getByRole('cell')).toHaveText(['550', '+300'])
    await expect(loserRow.getByRole('cell')).toHaveText(['50', '−300'])
    await expect(winnerRow).toContainText('lent 50 to Bot 1')
    await page.getByRole('radio', { name: '한국어' }).click()
    await expect(paper.getByRole('columnheader')).toHaveText([
      '이름',
      '지금 가진 칩',
      '딴/잃은 칩'
    ])
    await expect(
      paper.getByRole('row').filter({ hasText: /^나/ })
    ).toContainText('컴퓨터 1한테 50 빌려줬어요')
    await expect(paper).toContainText('나한테 50 빌렸어요')
  }
)

test(
  'a long room paper scrolls above the player with its headings and actions visible',
  {
    tag: '@phone'
  },
  async ({ page }) => {
    const table = E.newTable()
    E.sit(table, 'a', 'Alex')
    for (let n = 1; n <= 6; n++) {
      E.sit(table, 'b' + n, 'Player ' + n)
      E.leave(table, 'b' + n)
    }
    E.sit(table, 'b', 'Jamie')
    E.deal(table, () => 0)
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(text => {
        if (String(text).includes('"hi"')) ws.send('{"hi":1}')
      })
      ws.send(
        JSON.stringify({
          ...E.view(table, 'a', () => true),
          me: 'a',
          was: null,
          skipIn: {},
          deal: false,
          needed: true
        })
      )
    })
    await page.goto('/t/dev?lang=en')
    await page.getByRole('button', { name: 'Menu' }).click()
    const menu = page.getByRole('dialog')
    const paper = menu.locator('.paper')
    const scrolls = menu.locator('.scrolls')
    await expect
      .poll(async () => {
        const own = await page.locator('.me').boundingBox()
        const sheet = await menu.boundingBox()
        return sheet!.y + sheet!.height <= own!.y + 1
      })
      .toBe(true)
    await expect
      .poll(() => scrolls.evaluate(e => e.scrollHeight > e.clientHeight))
      .toBe(true)
    await paper
      .getByRole('rowheader', { name: /Player 6/ })
      .scrollIntoViewIfNeeded()
    await expect(
      paper.getByRole('rowheader', { name: /Player 6/ })
    ).toBeInViewport()
    await expect(
      paper.getByRole('columnheader', { name: 'Chips now' })
    ).toBeInViewport()
    await expect(menu.getByRole('button', { name: 'Close' })).toBeInViewport()
    await expect(
      menu.getByRole('button', { name: 'Fold and leave' })
    ).toBeInViewport()
  }
)
