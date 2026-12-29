// Plays one hand by the rules and keeps what one person would be sent at every moment that matters: bun test/moments.ts > file.json
// The pictures of all of them together are the quickest way to see whether the table says what it should.
import * as E from '../src/engine'
const rng = (seed: number) => (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n }
const out: { name: string; ask: string; view: unknown }[] = []
const names: Record<string, string> = { me: 'Jane', mom: 'Mom', dad: 'Dad', sis: 'Sis' }
const on = () => true
let t: E.Table
const keep = (name: string, ask: string, extra: Record<string, unknown> = {}) => {
  const v: any = structuredClone(E.view(t, 'me', on)), h = t.hand
  out.push({ name, ask, view: { ...v, me: 'me', practice: false, was: null, skipIn: {}, deal: (E.playing(t) ? !!h!.due : t.players.length > 1) && t.dealer === 'me', ...extra } })
}
const fresh = (who = ['me', 'mom', 'dad', 'sis']) => { t = E.newTable(); for (const p of who) E.sit(t, p, names[p]); t.dealer = 'dad' }
const run = (seed: number, dealer = 'dad') => { t.dealer = dealer; (E.deal as any)(t, rng(seed), 0, dealer, t.players.map(p => p.id)) }
const show = (but: string[] = []) => { for (const s of t.hand!.seats) if (!but.includes(s.id) && !s.pick) E.pick(t, s.id, s.down.slice(0, 2)) }
const act = (m: E.Move) => E.act(t, t.hand!.seats[t.hand!.turn].id, m), turn = () => t.hand!.seats[t.hand!.turn]?.id
const until = (id: string, m: (o: E.Options) => E.Move = o => (o.check ? { k: 'check' } : { k: 'call' })) => { for (let i = 0; i < 9 && turn() && turn() !== id; i++) act(m(E.options(t, turn())!)) }
const finish = () => { for (let i = 0; i < 40 && E.playing(t); i++) if (t.hand!.due) E.nextCard(t); else act(E.options(t, turn())!.check ? { k: 'check' } : { k: 'call' }) }
// a deal where somebody else shows the highest cards and starts, so that it takes a while before it's your turn
const seedWhere = (f: () => boolean, set: (seed: number) => void) => { for (let s = 7; s < 4000; s++) { set(s); if (f()) return s } throw new Error('no such deal') }

fresh(); keep('Before the first hand', 'You wait: Dad has the deck.')
fresh(); keep('Before the first hand, you have the deck', 'Deal.', { dealer: 'me', deal: true })
fresh(); run(11); keep('Choose two to show', 'Pick two.')
show(['me', 'mom']); E.pick(t, 'me', t.hand!.seats.find(s => s.id === 'me')!.down.slice(0, 2)); keep('You have chosen, Mom hasn’t', 'Wait for Mom.')
E.pick(t, 'mom', t.hand!.seats.find(s => s.id === 'mom')!.down.slice(0, 2)); keep('Everyone’s two are up', 'Wait for Dad to deal.')
const s1 = seedWhere(() => turn() === 'mom', s => { fresh(); run(s); show(); E.nextCard(t) }); keep('Round 1, Mom starts', 'Wait for Mom.')
act({ k: 'raise', to: 4 }); keep('Mom has bet 4', 'You’ll owe 4. Wait for Dad.')
until('me'); keep('Your turn, 4 to call', 'Fold, call or raise.')
act({ k: 'raise', to: 12 }); keep('You raised to 12', 'Mom and the others have to answer.')
until('sis'); keep('Two have called, Sis hasn’t', 'Wait for Sis.'); act({ k: 'fold' }); keep('Round 1 is over', 'Wait for Dad to deal.')
E.nextCard(t); until('me'); keep('Round 2, your turn, nobody has bet', 'Fold, check, bet or go all in.')
if (turn() === 'me') act({ k: 'check' }); while (turn() && turn() !== 'mom') act({ k: 'check' }); if (turn()) act({ k: 'raise', to: 137 }); until('me'); if (turn() === 'me') keep('Mom has bet 137', 'Call 137?')
finish(); keep('The end, cards compared', 'Read who won and with what.')
fresh(); run(s1); show(); E.nextCard(t); act({ k: 'raise', to: 3 }); while (E.playing(t)) act({ k: 'fold' }); keep('Everyone else folded', 'Mom won. Next hand?')
fresh(); run(s1, 'me'); show(); E.nextCard(t); until('me'); keep('You deal and it’s your turn', 'Check or bet.')
fresh(); { const p = E.player(t, 'me'), q = E.player(t, 'sis'); q.has = E.plus(q.has, [0, 0, 20]); p.has = E.plus(p.has, [0, 0, 20], -1); p.has = E.plus(p.has, [0, 2, 0]); q.has = E.plus(q.has, [0, 2, 0], -1); for (const x of [p, q]) x.chips = E.worth(x.has) }
run(s1); { const p = E.player(t, 'me'), q = E.player(t, 'sis'); q.has = E.plus(q.has, [0, 0, p.has[2]]); p.has = E.plus(p.has, [0, 0, p.has[2]], -1); for (const x of [p, q]) x.chips = E.worth(x.has) } show(); E.nextCard(t); if (turn() === 'mom') act({ k: 'raise', to: 4 }); until('me'); keep('4 to call and no whites', 'A red in, six back.')
fresh(); run(s1); show(); E.nextCard(t); act({ k: 'raise', to: 4 }); until('me'); act({ k: 'call' }); while (turn()) act({ k: 'call' }); E.nextCard(t); while (turn() && E.options(t, turn())) { const o = E.options(t, turn())!; act(o.max ? { k: 'raise', to: o.max } : { k: 'call' }) } keep('Everybody is all in', 'All cards are open. Dad deals the last one.')
finish(); keep('Three are out of chips', 'One person has everything.')
fresh(); { const p = E.player(t, 'sis'), q = E.player(t, 'dad'); q.has = E.plus(q.has, p.has); p.has = [0, 0, 0]; for (const x of [p, q]) x.chips = E.worth(x.has) } run(s1); show(); E.nextCard(t); keep('Sis is out of chips', 'Lend her some, or play on.')
fresh(['me', 'mom']); run(s1); show(); E.nextCard(t); until('me'); keep('Only two of you', 'Your turn.')
console.log(JSON.stringify(out))
