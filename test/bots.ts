// How the bots play among themselves: node test/bots.ts [HANDS]. A family evening isn't a row of all-ins.
import * as E from '../src/engine.ts'
import { carry, choose, decide, STYLES } from '../src/bot.ts'
const N = +(process.argv[2] ?? 400)
const guest = process.argv[3] ?? '' // guest: pushy (raises half the time) or allin (says all in whenever they can)
const rng: E.Rng = n => Math.floor(Math.random() * n)
const pots: number[] = []
let allin = 0
let shown = 0
let bust = 0
let raises = 0
let acts = 0
let folds1 = 0
let big = 0
let changes = 0
let most = 0
let evenings = 0
let t = E.newTable()
let n = 0
const fresh = () => {
  t = E.newTable()
  n = 0
  evenings++
  for (let i = 0; i < 4; i++) E.sit(t, `~${i}`, `b${i}`)
}
fresh()
// A stranger who raises half the time (pushy), or says all in whenever they can (allin).
function guestMove(o: E.Options, h: E.Hand): E.Move {
  const raises = guest === 'allin' ? h.street > 1 : rng(2) === 1
  if (!o.max || !raises) return { k: o.check ? 'check' : 'call' }
  const more = h.high + 1 + rng(h.street === 1 ? 4 : 25)
  return { k: 'raise', to: guest === 'allin' ? o.max : Math.min(o.max, more) }
}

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
    const id = h.seats[h.turn].id
    const o = E.options(t, id)!
    const want =
      guest && id === '~3'
        ? guestMove(o, h)
        : decide(
            E.view(t, id, () => true),
            id,
            STYLES[+id[1] % 3],
            rng
          )
    let c = carry(t, id, want)
    let i = 0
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
  if (E.total(t).join() !== '16,32,80')
    throw new Error(`chips came or went: ${E.total(t).join()}`)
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
