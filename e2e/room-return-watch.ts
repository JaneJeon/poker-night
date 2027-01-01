import type { Page } from '@playwright/test'

export interface RoomReturnFrame {
  at: number
  width: number
  returned: number
  gathered: boolean
  separate: boolean
  togetherAtDeck: boolean
  rootCards: number
  newVisible: number
  canAct: boolean
  heldTop: number
}

declare global {
  interface Window {
    roomReturns: {
      frames: RoomReturnFrame[]
      done: boolean
      seenReturn: boolean
    }
  }
}

export async function watchReturn(page: Page) {
  return page.evaluate(() => {
    const oldCards = document.querySelectorAll(
      '.hand .cards li:not(.gap,.hole)'
    ).length
    const watch = {
      frames: [] as RoomReturnFrame[],
      done: false,
      seenReturn: false
    }
    window.roomReturns = watch
    let previous: DOMRect[] = []
    const visible = (e: Element) => {
      const css = getComputedStyle(e)
      return css.visibility === 'visible' && Number(css.opacity) > 0.95
    }
    const apart = (a: DOMRect, b: DOMRect) =>
      a.right < b.left ||
      a.left > b.right ||
      a.bottom < b.top ||
      a.top > b.bottom
    requestAnimationFrame(function frame() {
      const moving = [
        ...document.querySelectorAll<HTMLElement>('#air [data-return-card]')
      ]
      const pile = moving.map(c => c.getBoundingClientRect())
      const deck = document.querySelector('.deck')!.getBoundingClientRect()
      const cards = [
        ...document.querySelectorAll('.hand .cards li:not(.gap,.hole)')
      ]
      const still =
        pile.length === previous.length &&
        pile.every(
          (r, i) =>
            Math.abs(r.x - previous[i].x) < 0.4 &&
            Math.abs(r.y - previous[i].y) < 0.4 &&
            Math.abs(r.width - previous[i].width) < 0.4
        )
      if (moving.length) watch.seenReturn = true
      watch.frames.push({
        at: performance.now(),
        width: innerWidth,
        returned: moving.length,
        gathered:
          moving.length === oldCards &&
          still &&
          moving.every(c => c.classList.contains('back')) &&
          pile.every(r => r.width > r.height),
        separate: pile.every(r => apart(r, deck)),
        togetherAtDeck:
          moving.length === oldCards &&
          pile.every(
            r =>
              r.width < r.height &&
              Math.abs(r.x + r.width / 2 - deck.x - deck.width / 2) <
                deck.width * 0.4 &&
              Math.abs(r.y + r.height / 2 - deck.y - deck.height / 2) <
                deck.width * 0.4
          ),
        rootCards: cards.length,
        newVisible: watch.seenReturn
          ? cards.filter(
              c => visible(c) && [...c.querySelectorAll('.card')].some(visible)
            ).length
          : 0,
        canAct: !!document.querySelector('.bar button:enabled'),
        heldTop: document.querySelectorAll('#air .held2').length
      })
      previous = pile
      if (!watch.done) requestAnimationFrame(frame)
    })
    return oldCards
  })
}
