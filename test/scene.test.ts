import { expect, test, vi } from 'vitest'
import { sit } from '../dev/scene.ts'
import { choose } from '../src/bot.ts'
import { type view, worth } from '../src/engine.ts'

type View = ReturnType<typeof view>

test('owe.short-of-a-colour: the parts-table bot exchanges before it pays', () => {
  vi.useFakeTimers()
  // A seeded parts-table evening. Folding repeatedly leaves the other three
  // players to play until a bot needs to break one of its chips.
  let seed = 7921
  const random = vi
    .spyOn(Math, 'random')
    .mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const moments: View[] = []
  try {
    const hear = sit(raw => {
      const said = JSON.parse(raw) as View & { no?: string }
      expect(said.no).toBeUndefined()
      moments.push(said)
    }, true)
    vi.runAllTimers()
    for (let step = 0; step < 100; step++) {
      const { hand, options } = moments.at(-1)!
      if (hand!.no > 5) break
      if (hand!.over || hand!.due) hear('{"t":"deal"}')
      else if (!hand!.street) {
        const me = hand!.seats.find(s => s.id === 'me')!
        hear(JSON.stringify({ t: 'pick', cards: choose(me.down!) }))
      } else {
        expect(options).not.toBeNull()
        hear('{"t":"act","move":{"k":"fold"}}')
      }
      vi.runAllTimers()
    }
    expect(moments.at(-1)!.hand!.no).toBe(6)
    const exchanges = moments.filter(
      (moment, i) =>
        moment.news?.k === 'swap' && moment.news.n !== moments[i - 1]?.news?.n
    )
    // Dad cannot put in the two whites he decided to bet in the second
    // hand. He breaks a red with Sis, then makes that same two-white bet.
    expect(exchanges[0]).toMatchObject({
      hand: { no: 2, street: 1, n: 0, turn: '~1' },
      news: { who: '~1', to: '~2', c: [0, 1, 0], back: [0, 0, 10] }
    })
    for (const after of exchanges) {
      const before = moments[moments.indexOf(after) - 1]
      const { who, c, back } = after.news!
      expect(after.hand!.turn).toBe(who)
      expect(after.hand!.n).toBe(before.hand!.n)
      expect(worth(c!)).toBe(worth(back!))
      expect(after.players.map(p => p.chips)).toEqual(
        before.players.map(p => p.chips)
      )
      const then = moments
        .slice(moments.indexOf(after) + 1)
        .find(
          moment =>
            moment.hand!.no === after.hand!.no && moment.hand!.n > after.hand!.n
        )
      expect(then?.hand?.did?.id).toBe(who)
      expect(then?.hand?.did?.k).not.toBe('fold')
      if (after === exchanges[0])
        expect(then?.hand?.did).toMatchObject({ k: 'bet', n: 2, c: [0, 0, 2] })
    }
  } finally {
    vi.useRealTimers()
    random.mockRestore()
  }
})
