// Every word on the table and the thing it stands by. A word labels one thing, or is something a person at the table would say.
import { cannotChoose, dealerAway, lit, youChoose, yourTurn } from './lit.ts'
import type { Word } from './word.ts'
import { NONE, worth } from '../../engine.ts'
import {
  personOf,
  seatOf,
  wonBy,
  type HandSaid,
  type Said,
  type SeatSaid
} from '../things/said.ts'

/** Where a word stands: by somebody's bet, name, cards, won heap or finished result, or in the strip. */
export type LabelAt = 'bet' | 'name' | 'cards' | 'won' | 'result' | 'strip'
export interface Label {
  at: LabelAt
  /** Whose bet, name, cards, won heap or result. Null for the strip. */
  who: string | null
  word: Word
}

export function labels(said: Said, quiet: boolean): Label[] {
  const hand = said.hand
  const away = said.players
    .filter(p => !p.on)
    .map((p): Label => ({ at: 'name', who: p.id, word: { say: 'away' } }))
  if (!hand) return [...away, ...ofYou(said, quiet)]
  return [
    ...away,
    ...ofTheNext(said, hand),
    ...hand.seats.flatMap(seat => ofSeat(hand, seat)),
    ...ofRound(hand),
    ...ofYou(said, quiet),
    ...ofTheEnd(said, hand)
  ]
}

function ofSeat(hand: HandSaid, seat: SeatSaid): Label[] {
  const who = seat.id
  // Folded cards lie there until the next deal, and so does the word by them.
  if (seat.folded) return [{ at: 'cards', who, word: { say: 'folded' } }]
  const said = seat.last
  if (hand.over || !said || said.k === 'fold') return []
  if (said.k === 'check') {
    // Nothing moved, so it stands by the name, and goes with the next bet.
    const nobodyHasBet = hand.high === 0
    return nobodyHasBet ? [{ at: 'name', who, word: { say: 'checked' } }] : []
  }
  if (!seat.bet) return []
  if (said.allin) {
    return [{ at: 'bet', who, word: { say: 'allIn', n: seat.bet } }]
  }
  if (said.k === 'call') return [{ at: 'bet', who, word: { say: 'called' } }]
  const say = said.k === 'bet' ? 'bet' : 'raisedTo'
  return [{ at: 'bet', who, word: { say, n: said.n } }]
}

/** Whoever is here and has no cards to play, because they came during the hand, gets some with the next one. */
function ofTheNext(said: Said, hand: HandSaid): Label[] {
  if (hand.over) return []
  return said.players
    .filter(p => {
      const seat = seatOf(said, p.id)
      const cannotSee = !seat?.ready && cannotChoose(said, p.id)
      return p.on && (seat ? cannotSee : p.chips)
    })
    .map(p => ({ at: 'name', who: p.id, word: { say: 'nextHand' } }))
}

/** The round, and who starts its betting: while betting is still part of the hand. */
function ofRound(hand: HandSaid): Label[] {
  if (hand.over || hand.street === 0) return []
  const round: Label = {
    at: 'strip',
    who: null,
    word: { say: 'round', round: hand.street }
  }
  if (hand.faceUp || !hand.lead) return [round]
  return [round, { at: 'name', who: hand.lead, word: { say: 'first' } }]
}

/** What stands where your own name would be. */
function ofYou(said: Said, quiet: boolean): Label[] {
  const who = said.me
  if (yourTurn(said, quiet)) {
    return [{ at: 'name', who, word: { say: 'yourTurn' } }]
  }
  if (!quiet && youChoose(said))
    return [{ at: 'name', who, word: { say: 'pickTwo' } }]
  if (!quiet && who && dealerAway(said))
    return [
      {
        at: 'name',
        who,
        word: { say: said.deal ? 'youCanDeal' : 'anotherCanDeal' }
      }
    ]
  // The table waits for you, and it's neither for a bet nor for two cards: you have the deck.
  const waitsForDeal = !said.hand || !!said.hand.over || said.hand.due
  if (who && waitsForDeal && lit(said, quiet).includes(who))
    return [{ at: 'name', who, word: { say: 'youDeal' } }]
  return []
}

/** Only when a hand is over is anything named: what each shown hand is, and what was won. */
function ofTheEnd(said: Said, hand: HandSaid): Label[] {
  const over = hand.over
  if (!over) return []
  const hands = over.shown.map((who): Label => {
    return { at: 'cards', who, word: { say: 'hand', best: over.best[who] } }
  })
  const won = Object.entries(over.gain).flatMap(([who, n]): Label[] => {
    // The preceding step for reading the hands has no awarded chips yet.
    if (!personOf(said, who) || !worth(over.got[who] ?? NONE)) return []
    const at = worth(wonBy(said, who)) ? 'won' : 'result'
    return [{ at, who, word: { say: 'won', n } }]
  })
  return [...hands, ...won]
}
