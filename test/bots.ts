// How the bots play among themselves: node test/bots.ts [HANDS]. A family evening isn't a row of all-ins.
import * as E from '../src/engine.ts'
import { carry, choose, decide, STYLES } from '../src/bot.ts'
const N = +(process.argv[2] ?? 400),
  guest = process.argv[3] ?? '' // guest: pushy (raises half the time) or allin (says all in whenever they can)
const rng: E.Rng = n => Math.floor(Math.random() * n),
  pots: number[] = []
let allin = 0,
  shown = 0,
  bust = 0,
  raises = 0,
  acts = 0,
  folds1 = 0,
  big = 0,
  changes = 0,
  most = 0,
  evenings = 0
let t = E.newTable(),
  n = 0
const fresh = () => {
  t = E.newTable()
  n = 0
  evenings++
  for (let i = 0; i < 4; i++) E.sit(t, `~${i}`, `b${i}`)
}
fresh()
for (let k = 0; k < N; k++) {
  // One evening is thirty hands. When somebody is broke it's over, because nothing brings new chips to the table.
  if (n === 30) fresh()
  if (t.players.some(p => !p.chips)) {
    bust++
    fresh()
  }
  n++
  E.deal(t, rng)
  const h = t.hand!
  let any = false
  for (const s of h.seats) E.pick(t, s.id, choose(s.down))
  while (!h.over) {
    if (h.due) {
      E.nextCard(t)
      continue
    }
    const id = h.seats[h.turn].id,
      o = E.options(t, id)!,
      want = (
        guest && id === '~3'
          ? o.max && (guest === 'allin' ? h.street > 1 : rng(2))
            ? {
                k: 'raise',
                to:
                  guest === 'allin'
                    ? o.max
                    : Math.min(o.max, h.high + 1 + rng(h.street === 1 ? 4 : 25))
              }
            : o.check
              ? { k: 'check' }
              : { k: 'call' }
          : decide(
              E.view(t, id, () => true),
              id,
              STYLES[+id[1] % 3],
              rng
            )
      ) as E.Move
    let c = carry(t, id, want),
      i = 0
    for (; c.change; c = carry(t, id, want)) {
      E.swap(t, id, c.change.k, c.change.who)
      i++
      changes++
    }
    const m = c.move
    most = Math.max(most, i)
    acts++
    if (m.k === 'raise') raises++
    if (m.k === 'fold' && h.street === 1) folds1++
    E.act(t, id, m)
    if (h.did?.allin && !(guest && id === '~3')) any = true
  }
  if (String(E.total(t)) !== '16,32,80')
    throw new Error('chips came or went: ' + E.total(t))
  if (any) allin++
  if (h.over.showdown) shown++
  const pot = Object.values(h.over.gain).reduce((a, b) => a + b, 0)
  pots.push(pot)
  if (pot > 200) big++
}
pots.sort((a, b) => a - b)
const pc = (x: number) => (100 * x).toFixed(0) + '%'
console.log(
  `${N} hands: a bot all in ${pc(allin / N)}, shown at the end ${pc(shown / N)}, pot middle ${pots[N >> 1]}, one in ten over ${pots[Math.floor(N * 0.9)]}, biggest ${pots.at(-1)}, over 200 in ${pc(big / N)}, somebody broke in ${bust} of ${evenings} evenings, raises ${pc(raises / acts)} of moves, folds in round 1 per hand ${(folds1 / N).toFixed(2)}, chips changed ${(changes / N).toFixed(2)} times a hand, at most ${most} before one move`
)
