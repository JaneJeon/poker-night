// The signs and words of the table, checked against whole random evenings. Each test carries the name of its line in
// docs/EXPECTATIONS.md.
import { describe, expect, it } from 'vitest'
import { worth, type Best } from '../../src/engine.ts'
import { buttons } from '../../src/app/signs/buttons.ts'
import { shown } from '../../src/app/signs/end.ts'
import { labels, type Label } from '../../src/app/signs/labels.ts'
import { lit } from '../../src/app/signs/lit.ts'
import { outlines, type Outline } from '../../src/app/signs/outlines.ts'
import type { Word } from '../../src/app/signs/word.ts'
import { evening } from '../../src/app/situations/evening.ts'
import type { Reason } from '../../src/app/things/limits.ts'
import type { Said } from '../../src/app/things/said.ts'
import { unpacked } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import { onButton, text, whyNot } from '../../src/app/words/words.ts'

/** Every moment of forty evenings with two, three and four people, as each of them sees it. */
const SEEN: Said[] = Array.from({ length: 40 }, (_, seed) => seed).flatMap(
  seed => {
    const people = 2 + (seed % 3)
    const ids = Array.from({ length: people }, (_, i) => `p${i}`)
    const moments = [...evening({ seed, people, hands: 5 })]
    return moments.flatMap(moment => ids.map(me => moment(me)))
  }
)
const playing = SEEN.filter(t => t.hand && !t.hand.over)
const betting = playing.filter(t => t.hand!.street > 0 && !t.hand!.due)
const choosing = playing.filter(t => t.hand!.street === 0 && !t.hand!.due)
const over = SEEN.filter(t => t.hand?.over)

const nothingHeld = unpacked()
const wordsAt = (t: Said, at: Label['at'], who: string | null = null) =>
  labels(t, false)
    .filter(l => l.at === at && l.who === who)
    .map(l => l.word)
const says = (t: Said, say: Word['say']) =>
  labels(t, false).filter(l => l.word.say === say)
const owed = (t: Said) =>
  outlines(t, nothingHeld).filter(
    (o): o is Extract<Outline, { of: 'chips' }> => o.of === 'chips'
  )

it('looks at enough of every kind of moment', () => {
  expect(betting.length).toBeGreaterThan(500)
  expect(choosing.length).toBeGreaterThan(100)
  expect(over.filter(t => t.hand!.over!.showdown).length).toBeGreaterThan(50)
  expect(over.filter(t => !t.hand!.over!.showdown).length).toBeGreaterThan(50)
})

describe('the lit name', () => {
  it('sign.lit-only-waited-for: nobody is lit while something is going on', () => {
    for (const t of SEEN) expect(lit(t, true)).toEqual([])
  })
  it('other.one-name-lit: while bets are made, exactly the person whose turn it is', () => {
    for (const t of betting) expect(lit(t, false)).toEqual([t.hand!.turn])
  })
  it('pick.own-pace: while two are chosen, everybody who has not shown theirs yet', () => {
    for (const t of choosing) {
      const notYet = t.hand!.seats.filter(s => !s.ready && !s.folded)
      expect(lit(t, false)).toEqual(notYet.map(s => s.id))
    }
  })
  it('deal.waits-for-dealer: when the betting is done, the dealer', () => {
    for (const t of playing.filter(t => t.hand!.due))
      expect(lit(t, false)).toEqual([t.dealer])
  })
  it('wait.dealer-is-lit: between hands, the dealer', () => {
    for (const t of SEEN.filter(t => !t.hand || t.hand.over))
      expect(lit(t, false)).toEqual(t.dealer ? [t.dealer] : [])
  })
})

describe('your turn', () => {
  it('turn.lit-line: "Your turn" stands where your name would be exactly while the table waits for your bet', () => {
    for (const t of SEEN) {
      const yours = wordsAt(t, 'name', t.me).some(w => w.say === 'yourTurn')
      expect(yours).toBe(!!t.options)
    }
  })
  it('turn.only-betting: never for choosing two, dealing, or when a hand is over', () => {
    const notBetting = SEEN.filter(t => !betting.includes(t))
    for (const t of notBetting) expect(says(t, 'yourTurn')).toEqual([])
  })
  it('deal.is-not-a-turn: not for the dealer while the deck is awaited, folded or not', () => {
    for (const t of playing.filter(t => t.hand!.due && t.me === t.dealer))
      expect(says(t, 'yourTurn')).toEqual([])
  })
  it('sign.lit-only-waited-for: and not while something is going on', () => {
    for (const t of betting)
      expect(labels(t, true).some(l => l.word.say === 'yourTurn')).toBe(false)
  })
})

describe('what somebody said', () => {
  it('other.bet-by-their-chips: a word for a bet stands by chips on that person’s bet spot', () => {
    for (const t of playing)
      for (const label of labels(t, false).filter(l => l.at === 'bet')) {
        const seat = t.hand!.seats.find(s => s.id === label.who)!
        expect(seat.bet).toBeGreaterThan(0)
      }
  })
  it('other.word-is-what-was-said: a raise to 12 reads "Raised to 12"', () => {
    const raised = betting.flatMap(t =>
      says(t, 'raisedTo').map(l => ({ t, l }))
    )
    expect(raised.length).toBeGreaterThan(20)
    for (const { t, l } of raised) {
      const seat = t.hand!.seats.find(s => s.id === l.who)!
      expect(text(en, l.word)).toBe(`Raised to ${seat.last!.n}`)
    }
  })
  it('allin.chips-on-bet-spot: "All in" carries what stands on the bet spot', () => {
    const allIn = playing.flatMap(t => says(t, 'allIn').map(l => ({ t, l })))
    expect(allIn.length).toBeGreaterThan(5)
    for (const { t, l } of allIn) {
      const seat = t.hand!.seats.find(s => s.id === l.who)!
      expect(l.word).toEqual({ say: 'allIn', n: seat.bet })
      expect(t.players.find(p => p.id === l.who)!.chips).toBe(0)
    }
  })
  it('other.checked-by-name: "Checked" stands by the name and goes with the next bet', () => {
    const checked = betting.flatMap(t =>
      says(t, 'checked').map(l => ({ t, l }))
    )
    expect(checked.length).toBeGreaterThan(50)
    for (const { t, l } of checked) {
      expect(l.at).toBe('name')
      expect(t.hand!.high).toBe(0)
    }
    const afterABet = betting.filter(
      t => t.hand!.high > 0 && t.hand!.seats.some(s => s.last?.k === 'check')
    )
    expect(afterABet.length).toBeGreaterThan(5)
    for (const t of afterABet) expect(says(t, 'checked')).toEqual([])
  })
  it('fold.cards-stay-folded: "Folded" stands by the cards of everybody who folded', () => {
    for (const t of playing)
      for (const seat of t.hand!.seats)
        expect(wordsAt(t, 'cards', seat.id)).toEqual(
          seat.folded ? [{ say: 'folded' }] : []
        )
  })
  it('end.folded-stays: and stays when the hand is over', () => {
    const withFolded = over.filter(t => t.hand!.seats.some(s => s.folded))
    expect(withFolded.length).toBeGreaterThan(50)
    for (const t of withFolded)
      for (const seat of t.hand!.seats.filter(s => s.folded))
        expect(wordsAt(t, 'cards', seat.id)).toEqual([{ say: 'folded' }])
  })
  it('lost.others-see-away: "Away" stands by the name of somebody the table can’t reach', () => {
    const t = structuredClone(betting[0])
    t.players[1].on = false
    expect(wordsAt(t, 'name', t.players[1].id)).toContainEqual({ say: 'away' })
    expect(says(betting[0], 'away')).toEqual([])
  })
})

describe('the round and who starts it', () => {
  it('first.label-by-name: "1st" stands by the name of whoever starts the betting, until the hand is over', () => {
    for (const t of playing.filter(t => t.hand!.street > 0))
      expect(says(t, 'first')).toEqual([
        { at: 'name', who: t.hand!.lead, word: { say: 'first' } }
      ])
    for (const t of [...choosing, ...over]) expect(says(t, 'first')).toEqual([])
  })
  it('round.word-by-heap: the word for the round stands in the strip, from the first card on', () => {
    for (const t of playing.filter(t => t.hand!.street > 0))
      expect(wordsAt(t, 'strip')).toEqual([
        { say: 'round', round: t.hand!.street }
      ])
    for (const t of [...choosing, ...over])
      expect(wordsAt(t, 'strip')).toEqual([])
  })
})

describe('the end of a hand', () => {
  const compared = over.filter(t => t.hand!.over!.showdown)
  it('app.no-thinking: no hand is named while it is being played', () => {
    for (const t of playing) expect(says(t, 'hand')).toEqual([])
  })
  it('sign.lifted-only-held, sign.shade-only-at-end: nothing is lifted or shaded from here during a hand', () => {
    for (const t of playing) expect(shown(t)).toEqual({})
  })
  it('end.counting-cards-lifted: in each shown hand the five that count are lifted and the other two are in shade', () => {
    for (const t of compared) {
      const hands = shown(t)
      expect(Object.keys(hands).sort()).toEqual([...t.hand!.over!.shown].sort())
      for (const [who, hand] of Object.entries(hands)) {
        const seat = t.hand!.seats.find(s => s.id === who)!
        expect(hand.lifted).toHaveLength(5)
        expect(hand.shaded).toHaveLength(2)
        expect([...hand.lifted, ...hand.shaded].sort()).toEqual(
          [...seat.down!, ...seat.up].sort()
        )
      }
    }
  })
  it('end.hand-is-named: the name of each shown hand stands by its cards', () => {
    for (const t of compared)
      for (const who of t.hand!.over!.shown) {
        const word = wordsAt(t, 'cards', who).find(w => w.say === 'hand')
        expect(word).toEqual({ say: 'hand', best: t.hand!.over!.best[who] })
      }
  })
  it('end.everyone-folded: when everybody else folded, nothing is shown and nothing is named', () => {
    for (const t of over.filter(t => !t.hand!.over!.showdown)) {
      expect(shown(t)).toEqual({})
      expect(says(t, 'hand')).toEqual([])
    }
  })
  it('end.won-stays-a-heap: "Won" stands by the won heap of everybody who took part of the pile, with what they took', () => {
    for (const t of over)
      expect(says(t, 'won')).toEqual(
        Object.entries(t.hand!.over!.gain).map(([who, n]) => {
          return { at: 'won', who, word: { say: 'won', n } }
        })
      )
  })
})

describe('outlines the table waits for', () => {
  it('owe.outline-for-everyone: everybody who still has to answer a bet shows what they owe', () => {
    for (const t of betting) {
      const owing = t.hand!.seats.filter(seat => {
        const has = t.players.find(p => p.id === seat.id)!.chips
        return !seat.folded && seat.bet < t.hand!.high && has > 0
      })
      expect(owed(t).map(o => o.place)).toEqual(owing.map(s => `bet:${s.id}`))
    }
  })
  it('owe.outline-on-bet-spot: each is worth what that person is short of the bet, or all they have', () => {
    for (const t of betting)
      for (const outline of owed(t)) {
        const who = outline.place.slice('bet:'.length)
        const seat = t.hand!.seats.find(s => s.id === who)!
        const has = t.players.find(p => p.id === who)!.chips
        expect(worth(outline.chips)).toBe(
          Math.min(t.hand!.high - seat.bet, has)
        )
      }
  })
  it('owe.outline-is-exact: yours is the very chips "Call" would pay, and worth the number on the button', () => {
    const mine = betting.filter(t => t.options && t.options.call > 0)
    expect(mine.length).toBeGreaterThan(50)
    for (const t of mine) {
      const outline = owed(t).find(o => o.place === `bet:${t.me}`)!
      expect(worth(outline.chips)).toBe(t.options!.call)
      if (t.pay?.c && !worth(t.pay.back)) expect(outline.chips).toEqual(t.pay.c)
    }
  })
  it('sign.outline-only-awaited: nobody owes anything while two are chosen, the deck is awaited, or the hand is over', () => {
    for (const t of SEEN.filter(t => !betting.includes(t)))
      expect(owed(t)).toEqual([])
  })
  it('pick.two-outlines: two card outlines wait in your spots until you have shown two', () => {
    for (const t of choosing) {
      const mine = t.hand!.seats.find(s => s.id === t.me)
      const waits = !!mine && !mine.ready && !mine.folded
      const spots = outlines(t, nothingHeld).filter(o => o.of === 'cards')
      expect(spots).toEqual(
        waits ? [{ of: 'cards', place: 'spots', cards: 2 }] : []
      )
    }
  })
  it('out.outline-of-a-stack: the outline of a stack stands where somebody without chips had theirs', () => {
    const broke = over.filter(t => t.players.some(p => p.chips === 0))
    expect(broke.length).toBeGreaterThan(5)
    for (const t of broke) {
      const stacks = outlines(t, nothingHeld).filter(o => o.of === 'stack')
      const out = t.players.filter(p => p.chips === 0)
      expect(stacks.map(o => o.place)).toEqual(out.map(p => `stacks:${p.id}`))
    }
  })
  it('allin.chips-on-bet-spot: somebody all in is not out of chips', () => {
    const allIn = playing.filter(t =>
      t.hand!.seats.some(
        s => !s.folded && t.players.find(p => p.id === s.id)!.chips === 0
      )
    )
    expect(allIn.length).toBeGreaterThan(5)
    for (const t of allIn) {
      const stacks = outlines(t, nothingHeld).filter(o => o.of === 'stack')
      const inTheHand = t.hand!.seats.filter(s => !s.folded).map(s => s.id)
      for (const o of stacks)
        expect(inTheHand).not.toContain(o.place.slice('stacks:'.length))
    }
  })
})

describe('both languages', () => {
  it('word.own-language: every word that came up reads as something in Korean and in English', () => {
    const all = SEEN.flatMap(t => labels(t, false).map(l => l.word))
    const kinds = new Set(all.map(w => w.say))
    expect([...kinds].sort()).toEqual(
      [
        'allIn',
        'bet',
        'called',
        'checked',
        'first',
        'folded',
        'hand',
        'pickTwo',
        'raisedTo',
        'round',
        'won',
        'yourTurn'
      ].sort()
    )
    for (const word of all) {
      expect(text(en, word)).toMatch(/\S/)
      expect(text(ko, word)).toMatch(/\S/)
    }
  })
  it('end.hand-is-named: a hand is called what people call it', () => {
    const nines: Best = {
      cat: 1,
      ranks: [7, 12, 5, 3],
      run: '',
      cards: [],
      score: 0
    }
    const lowest: Best = {
      cat: 4,
      ranks: [12, 3, 2, 1, 0],
      run: 'wheel',
      cards: [],
      score: 0
    }
    expect(text(en, { say: 'hand', best: nines })).toBe('Pair of nines')
    expect(text(ko, { say: 'hand', best: nines })).toBe('9 원페어')
    expect(text(en, { say: 'hand', best: lowest })).toBe('Straight to the five')
  })
})

describe('the buttons', () => {
  const now = (table: Said, quiet = false) => ({
    table,
    quiet,
    things: nothingHeld
  })
  const said = (t: Said) => buttons(now(t)).map(b => b.is)

  it('act.not-offered-if-impossible: no button while something is going on', () => {
    for (const t of SEEN) expect(buttons(now(t, true))).toEqual([])
  })
  it('fold.beside-check: on your turn Fold is always there, also when you could check', () => {
    const mine = betting.filter(t => t.options)
    for (const t of mine) expect(said(t)[0]).toBe('fold')
    expect(mine.filter(t => t.options!.check).length).toBeGreaterThan(50)
  })
  it('button.says-the-cloth: with nothing laid out the main button is a check, a call, an exchange, or all in', () => {
    for (const t of betting.filter(t => t.options)) {
      const [, main] = buttons(now(t))
      if (t.options!.check) expect(main.is).toBe('check')
      else if (t.pay?.change) expect(main.is).toBe('exchange')
      else expect(['call', 'all in']).toContain(main.is)
      if (main.is === 'call') expect(main.n).toBe(t.options!.call)
    }
  })
  it('allin.not-in-round1: "All in" is not there in round 1', () => {
    const round1 = betting.filter(t => t.options && t.hand!.street === 1)
    expect(round1.length).toBeGreaterThan(50)
    for (const t of round1) expect(said(t)).not.toContain('all in')
  })
  it('turn.only-betting: nobody has betting buttons when it is not their turn', () => {
    const betWords = ['fold', 'check', 'call', 'bet', 'raise', 'all in']
    for (const t of SEEN.filter(t => !t.options))
      for (const is of said(t)) expect(betWords).not.toContain(is)
  })
  it('deal.one-press: whoever may deal has that one button, and nobody else has it', () => {
    for (const t of SEEN) {
      const deals = said(t).filter(is => is === 'deal' || is === 'next hand')
      expect(deals).toHaveLength(t.deal ? 1 : 0)
      if (t.deal) expect(said(t)).toHaveLength(1)
    }
  })
  it('pick.show-needs-two: "Show these two" is not there until two cards lie in your spots', () => {
    for (const t of choosing) expect(said(t)).not.toContain('show')
  })
  it('word.own-language: every button reads as something in Korean and in English', () => {
    const name = (id: string) => id
    const all = SEEN.flatMap(t => buttons(now(t)))
    const kinds = new Set(all.map(b => b.is))
    expect(kinds.size).toBeGreaterThan(5)
    for (const button of all) {
      expect(onButton(en, button, name)).toMatch(/\S/)
      expect(onButton(ko, button, name)).toMatch(/\S/)
    }
  })
  it('exchange.word: the button says "Exchange" and with whom', () => {
    const offered = SEEN.flatMap(t => buttons(now(t))).filter(
      b => b.is === 'exchange'
    )
    expect(offered.length).toBeGreaterThan(0)
    for (const button of offered) {
      const withPile = button.exchange!.with === 'pot'
      expect(onButton(en, button, id => `(${id})`)).toBe(
        `Exchange with ${withPile ? 'the pile' : `(${button.exchange!.with})`}`
      )
    }
  })
})

describe('why something can’t be done', () => {
  it('act.forbidden-goes-back-with-why: every reason reads as something in both languages', () => {
    const name = () => 'Ann'
    const reasons: Reason[] = [
      { why: 'no black in round 1' },
      { why: 'at most this to open', n: 4 },
      { why: 'no all-in in round 1', who: 'p1', has: 12 },
      { why: 'no all-in in round 1', who: '', has: 12 },
      { why: 'they only have', who: 'p1', has: 12 },
      { why: 'more to call', n: 3 },
      { why: 'ten whites make a red' },
      { why: 'one colour at a time' },
      { why: 'nobody can change it' },
      { why: 'keep some for yourself' }
    ]
    for (const reason of reasons) {
      expect(whyNot(en, reason, name)).toMatch(/\S/)
      expect(whyNot(ko, reason, name)).toMatch(/\S/)
    }
    expect(whyNot(en, reasons[2], name)).toBe(
      'Ann has 12 left. No all-ins in round 1'
    )
    expect(whyNot(en, reasons[3], name)).toBe('No all-ins in round 1')
  })
})
