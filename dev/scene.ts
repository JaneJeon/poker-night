// A table where it's your turn and somebody has bet, with three simple others. It stands in for the server: call `sit` with what
// should happen to every message to the page, and give what comes back everything the page says.
import { choose, decide, STYLES } from '../src/bot.ts'
import * as E from '../src/engine.ts'

const rng: E.Rng = n => Math.floor(Math.random() * n)
const seats = ['me', '~0', '~1', '~2'],
  names = ['~me', 'Mom', 'Dad', 'Sis']
const has: E.Chips[] = [
  [4, 8, 11],
  [3, 9, 16],
  [5, 9, 3],
  [4, 6, 34]
]

function deal() {
  for (;;) {
    const t = E.newTable()
    seats.forEach((id, i) => E.sit(t, id, names[i]))
    t.players.forEach((p, i) => {
      p.has = [...has[i]]
      p.chips = E.worth(p.has)
    })
    t.dealer = '~1'
    E.deal(t, rng, Date.now(), '~1', seats)
    const h = t.hand!,
      next = () => h.seats[h.turn]?.id
    for (const s of h.seats) E.pick(t, s.id, choose(s.down))
    E.nextCard(t)
    while (!h.due) E.act(t, next(), { k: 'check' })
    E.nextCard(t)
    let bet = false
    for (; next() && next() !== 'me'; bet = true)
      E.act(t, next(), bet ? { k: 'call' } : { k: 'raise', to: 11 })
    if (bet && next()) return t
  }
}

export function sit(tell: (text: string) => void) {
  let t = deal(),
    timer: ReturnType<typeof setTimeout> | undefined
  const show = () =>
    tell(
      JSON.stringify({
        ...E.view(t, 'me', () => true),
        me: 'me',
        practice: true,
        was: null,
        skipIn: {},
        deal: E.playing(t) ? !!t.hand!.due : true
      })
    )
  function others() {
    clearTimeout(timer)
    const h = t.hand
    if (!h || h.over || h.due) return
    const who = h.street
      ? h.seats[h.turn]?.id
      : h.seats.find(s => s.id !== 'me' && !s.pick)?.id
    if (!who || who === 'me') return
    timer = setTimeout(
      () => {
        try {
          if (!h.street)
            E.pick(t, who, choose(h.seats.find(s => s.id === who)!.down))
          else {
            try {
              E.act(
                t,
                who,
                decide(
                  E.view(t, who, () => true),
                  who,
                  STYLES[+who[1]],
                  rng
                )
              )
            } catch {
              E.act(
                t,
                who,
                E.options(t, who)!.check ? { k: 'check' } : { k: 'call' }
              )
            }
          }
        } catch {
          E.skip(t, who)
        }
        show()
        others()
      },
      h.street ? 1500 : 700
    )
  }
  setTimeout(() => {
    show()
    others()
  }, 30)
  return (said: unknown) => {
    const m = JSON.parse(String(said))
    if (m.t === 'hi') return void setTimeout(() => tell('{"hi":1}'))
    if (m.t === 'hold' || m.t === 'look') return
    try {
      if (m.t === 'act') E.act(t, 'me', m.move)
      else if (m.t === 'pick') E.pick(t, 'me', m.cards)
      else if (m.t === 'swap') E.swap(t, 'me', m.k, m.with)
      else if (m.t === 'lend') E.lend(t, 'me', m.to, m.c)
      else if (m.t === 'reset') t = deal()
      else if (m.t === 'deal') {
        if (E.playing(t)) E.nextCard(t)
        else E.deal(t, rng, Date.now(), 'me', seats)
      }
    } catch (e) {
      tell(JSON.stringify({ no: (e as Error).message }))
    }
    setTimeout(() => {
      show()
      others()
    }, 60)
  }
}
