// One part of the table to try by hand, made of the app's own page, so it can never fall behind: bun test/part.ts OUT.html
// It starts where it's your turn and somebody has bet. With QUICK after the file name nobody takes their time: the others act at once and the pauses between moves are short. That's for tests. Everything runs in the page itself: the rules, and three simple others.
import { PAGE } from '../src/page'
const entry = `import * as E from '${import.meta.dir}/../src/engine'; import { choose, decide, STYLES } from '${import.meta.dir}/../src/bot'
const QUICK = ${process.argv[3] === 'QUICK'}, rng = (n: number) => Math.floor(Math.random() * n)
let t: any, sock: any, timer: any
const seat = ['me', '~0', '~1', '~2'], names = ['~me', 'Mom', 'Dad', 'Sis']
function scene() {
  for (;;) {
    t = E.newTable(); seat.forEach((id, i) => E.sit(t, id, names[i])); t.dealer = '~1'
    const has = [[4, 8, 11], [3, 9, 16], [5, 9, 3], [4, 6, 34]]; t.players.forEach((p: any, i: number) => { p.has = has[i]; p.chips = E.worth(p.has) })
    ;(E.deal as any)(t, rng, Date.now(), '~1', seat)
    for (const s of t.hand.seats) E.pick(t, s.id, choose(s.down)); E.nextCard(t)
    while (!t.hand.due) E.act(t, t.hand.seats[t.hand.turn].id, { k: 'check' }); E.nextCard(t)
    let bet = false
    while (t.hand.turn >= 0 && t.hand.seats[t.hand.turn].id !== 'me') { E.act(t, t.hand.seats[t.hand.turn].id, bet ? { k: 'call' } : { k: 'raise', to: 11 }); bet = true }
    if (bet && t.hand.turn >= 0) break
  }
}
const send = () => sock?.onmessage({ data: JSON.stringify({ ...E.view(t, 'me', () => true), me: 'me', practice: true, was: null, skipIn: {}, deal: E.playing(t) ? !!t.hand.due : true }) })
function others() {
  clearTimeout(timer)
  const h = t.hand
  if (!h || h.over || h.due) return
  const who = h.street ? h.seats[h.turn]?.id : h.seats.find((s: any) => s.id !== 'me' && !s.pick)?.id
  if (!who || who === 'me') return
  timer = setTimeout(() => { try { if (!h.street) E.pick(t, who, choose(h.seats.find((s: any) => s.id === who).down)); else { try { E.act(t, who, decide(E.view(t, who, () => true) as any, who, STYLES[+who[1]], rng)) } catch { E.act(t, who, E.options(t, who)!.check ? { k: 'check' } : { k: 'call' }) } } } catch { E.skip(t, who) } send(); others() }, QUICK ? 60 : h.street ? 1500 : 700)
}
;(window as any).WebSocket = class { readyState = 1; onmessage: any; onclose: any
  constructor() { sock = this; scene(); setTimeout(() => { send(); others() }, 30) }
  close() {}
  send(x: string) {
    const m = JSON.parse(x)
    if (m.t === 'hi') return void setTimeout(() => this.onmessage({ data: '{"hi":1}' }))
    if (m.t === 'hold' || m.t === 'look') return
    try {
      if (m.t === 'act') E.act(t, 'me', m.move); else if (m.t === 'pick') E.pick(t, 'me', m.cards); else if (m.t === 'swap') E.swap(t, 'me', m.k, m.with, m.fromWon != null); else if (m.t === 'lend') E.lend(t, 'me', m.to, m.c, m.fromWon != null); else if (m.t === 'stack') E.stackWinnings(t, 'me')
      else if (m.t === 'reset') scene(); else if (m.t === 'deal') { if (E.playing(t)) E.nextCard(t); else (E.deal as any)(t, rng, Date.now(), 'me', seat) }
    } catch (e: any) { this.onmessage({ data: JSON.stringify({ no: e.message }) }) }
    setTimeout(() => { send(); others() }, 60)
  }
}`
await Bun.write('/tmp/part-entry.ts', entry)
const made = await Bun.build({ entrypoints: ['/tmp/part-entry.ts'], format: 'iife', minify: true, target: 'browser' }), js = (await made.outputs[0].text()).replaceAll('</script', '<\\/script')
const art = Buffer.from(await Bun.file(import.meta.dir + '/../art/courts.webp').arrayBuffer()).toString('base64')
let page = PAGE.replaceAll('/art/ART.webp', `data:image/webp;base64,${art}`).replace(/\/art\/DOOR\.jpg/g, '')
const at = page.indexOf('<script>'); if (at < 0) throw new Error('no script')
page = page.slice(0, at) + `<script>${js}</script>` + page.slice(at)
page = page.replace(/function draw\(\) \{/, 'function draw(){window.__table=S;window.__mine=ui;'); // the tests look at what the page knows
if (!page.includes('window.__table=S')) throw new Error('draw is written differently now')
if (process.argv[3] === 'QUICK') { const was = page; page = page.replace(/check: ?750, ?fold: ?900, ?call: ?1050, ?bet: ?1150, ?raise: ?1300/, 'check:300,fold:300,call:420,bet:420,raise:420').replace(/did\.allin \? 1700/g, 'did.allin ? 500').replace(/showdown \? 2200 : 700/g, 'showdown ? 600 : 300'); if (page === was) throw new Error('the pauses are written differently now') }
await Bun.write(process.argv[2], page.replaceAll('OGHOST', 'x'))
console.log(`${process.argv[2]} ${(page.length / 1024).toFixed(0)} KB, ${page.split('data:image/webp').length - 1} pictures`)
