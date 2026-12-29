// The words in both languages: on the table, on the buttons, and for why something can't be done. Each test carries the name of
// its line in docs/EXPECTATIONS.md.
import { describe, expect, it } from 'vitest'
import { exact, type Best } from '../../src/engine.ts'
import { nextQuotedChange } from '../../src/exchange.ts'
import { buttons } from '../../src/app/signs/buttons.ts'
import { labels } from '../../src/app/signs/labels.ts'
import type { Reason } from '../../src/app/things/limits.ts'
import { personOf, type Said } from '../../src/app/things/said.ts'
import { unpacked } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import { onButton, text, whyNot } from '../../src/app/words/words.ts'
import { SEEN } from './seen.ts'

const nothingHeld = unpacked()
const playing = SEEN.filter(t => t.hand && !t.hand.over)
const betting = playing.filter(t => t.hand!.street > 0 && !t.hand!.due)
const choosing = playing.filter(t => t.hand!.street === 0 && !t.hand!.due)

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
        'owes',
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
      const main = buttons(now(t)).find(b => b.side === 'middle')
      if (t.options!.check) expect(main?.is).toBe('check')
      else {
        const has = personOf(t, t.me!)!.has
        const payable = exact(has, t.options!.call, t.hand!.street > 1)
        const change = payable
          ? null
          : nextQuotedChange(has, t.pay?.change, t.changes)
        if (change) expect(main?.is).toBe('exchange')
        else if (payable || t.pay?.c)
          expect(['call', 'all in']).toContain(main?.is)
        else expect(main).toBeUndefined()
      }
      if (main?.is === 'call') expect(main.n).toBe(t.options!.call)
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
      { why: 'table changed' },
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
