// How deep should a starting stack be? Plays whole evenings between four bots at several depths.
// The bots are a stand-in for people, so read this for the shape, not the exact numbers.
import * as E from '../src/engine'
import { choose, decide, type Style } from '../src/bot'

const rng: E.Rng = n => Math.floor(Math.random() * n)
const tables: Record<string, Style[]> = {
  calm: [{ loose: 0.4, push: 0.15, bluff: 0.02 }, { loose: 0.6, push: 0.1, bluff: 0.02 }, { loose: 0.3, push: 0.2, bluff: 0.03 }, { loose: 0.5, push: 0.15, bluff: 0.02 }],
  lively: [{ loose: 0.9, push: 0.3, bluff: 0.08 }, { loose: 0.7, push: 0.4, bluff: 0.1 }, { loose: 1, push: 0.2, bluff: 0.05 }, { loose: 0.6, push: 0.35, bluff: 0.1 }],
}
const pct = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * q)]
const HOUR = 35, NIGHTS = Number(process.argv[2] ?? 150)
console.log('style  stack | someone out within 15 / 35 / 70 hands | pot median, 90th | hands where a black chip is needed')
for (const [name, styles] of Object.entries(tables)) for (const start of [100, 150, 200, 300, 500]) {
  const out: number[] = [], pots: number[] = []
  for (let k = 0; k < NIGHTS; k++) {
    const t = E.newTable()
    styles.forEach((_, i) => { E.sit(t, 'p' + i, ''); t.players[i].chips = start })
    let n = 0
    while (n < HOUR * 2 && t.players.every(p => p.chips > 0)) {
      E.deal(t, t.players.map(p => p.id), rng)
      n++
      const h = t.hand!
      for (const s of [...h.seats]) E.pick(t, s.id, choose(s.down))
      while (!h.over) {
        const id = h.seats[h.turn].id
        E.act(t, id, decide(E.view(t, id, () => true), id, styles[+id[1]], rng, 16))
      }
      pots.push(h.over!.pots.reduce((a, p) => a + p.n, 0))
    }
    out.push(t.players.every(p => p.chips > 0) ? Infinity : n)
  }
  const by = (n: number) => `${Math.round((100 * out.filter(x => x <= n).length) / NIGHTS)}%`.padStart(4)
  console.log(name.padEnd(6), String(start).padStart(5), '|', by(15), by(35), by(70), '|', pct(pots, 0.5), pct(pots, 0.9), '|',
    `${Math.round((100 * pots.filter(p => p >= 50).length) / pots.length)}%`)
}
