import { expect, test } from 'bun:test'
import * as E from '../src/engine'
import { client } from '../src/client'
import { planExchange, type ExchangePlan } from '../src/exchange'
import { PAGE } from '../src/page'
import { Room, type Message } from '../src/room'

function roomWith(...mixes: E.Chips[]) {
  const room = new Room(undefined, 1)
  mixes.forEach((has, i) => {
    const id = String(i)
    E.sit(room.t, id, id)
    room.playerOf[id] = id
    Object.assign(E.player(room.t, id), { has, chips: E.worth(has) })
  })
  return room
}

// The last script passes the shared rules into the legacy client. Execute that script with a
// client that hands the rules back, to catch changes that would break their use in the page.
const script = PAGE.slice(PAGE.lastIndexOf('<script>') + 8, PAGE.lastIndexOf('</script>'))
const legacyRules = new Function(`return ${script.replace(`(${client})`, '(rules => rules)')}`)()
const source = client.toString()

// Run the legacy offer itself without a DOM. Its two outputs are the shown chips and the
// messages that letting go sends. Feed those messages through the real room contract.
function legacyOffers(room: Room, id: string, held: E.Chips, messages: Message[], fromWon?: number) {
  const t = room.t, offers = source.slice(source.indexOf('function offers('), source.indexOf('const placeOf ='))
  const send = (m: Message) => { messages.push(m); expect(room.take(id, m)).toBe(true) }
  return new Function('S', 'mine', 'wonBy', 'worth', 'plus', 'KINDS', 'stack', 'T', 'between', 'U', 'gives', 'planExchange', 'shout', 'tell', 'sides', `${offers}\nreturn offers`)(
    room.view(id), () => E.player(t, id).has, (who: string) => E.plus(E.player(t, who).has, E.stacks(t, who), -1), E.worth, E.plus,
    ['k', 'r', 'w'], (kind: string) => kind, { change: 'Exchange' }, () => !E.playing(t), '', legacyRules.gives, legacyRules.planExchange, send, send,
    () => ({ heap: t.hand!.pot })
  )(held, held, fromWon)
}

const cases: { c: E.Chips; has: E.Chips; own: E.Chips; plan: ExchangePlan | null }[] = [
  { c: [1, 0, 0], has: [0, 4, 20], own: [1, 8, 0], plan: { get: [0, 4, 10], by: [0] } },
  { c: [1, 0, 0], has: [0, 5, 20], own: [1, 8, 0], plan: { get: [0, 4, 10], by: [0, 1] } },
  { c: [1, 0, 0], has: [0, 6, 20], own: [1, 0, 20], plan: { get: [0, 5, 0], by: [0] } },
  { c: [1, 0, 0], has: [0, 3, 20], own: [1, 8, 0], plan: { get: [0, 3, 20], by: [0] } },
  { c: [1, 0, 0], has: [0, 0, 50], own: [1, 8, 0], plan: { get: [0, 0, 50], by: [0] } },
  { c: [1, 0, 0], has: [0, 4, 9], own: [1, 8, 0], plan: null },
  { c: [2, 0, 0], has: [0, 7, 30], own: [2, 8, 0], plan: { get: [0, 7, 30], by: [0, 0] } },
  { c: [2, 0, 0], has: [0, 4, 60], own: [2, 8, 0], plan: { get: [0, 4, 60], by: [0, 0] } },
  { c: [2, 0, 0], has: [0, 9, 9], own: [2, 8, 0], plan: null },
  { c: [0, 5, 0], has: [1, 0, 50], own: [0, 5, 20], plan: { get: [1, 0, 0], by: [3] } },
  { c: [0, 2, 0], has: [0, 0, 40], own: [0, 2, 20], plan: { get: [0, 0, 20], by: [1, 1] } },
  { c: [0, 0, 20], has: [0, 2, 0], own: [0, 0, 20], plan: { get: [0, 2, 0], by: [2, 2] } },
]

test.each(cases)('exchange.both-halves-before: $c for chips in $has', ({ c, has, own, plan }) => {
  expect(planExchange(c, has, own)).toEqual(plan)
  expect(legacyRules.planExchange(c, has, own)).toEqual(plan)
  if (!plan) return
  const room = roomWith(own, has), before = E.total(room.t)
  for (const k of plan.by) expect(room.take('0', { t: 'swap', with: '1', k })).toBe(true)
  expect(E.player(room.t, '0').has).toEqual(E.plus(E.plus(own, c, -1), plan.get))
  expect(E.player(room.t, '1').has).toEqual(E.plus(E.plus(has, plan.get, -1), c))
  expect(E.total(room.t)).toEqual(before)
})

test('exchange.both-halves-before: a black pulled off the won heap returns four reds and ten whites', () => {
  const room = roomWith([1, 8, 1], [0, 4, 21], [1, 0, 1]), t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  while (!h.due) E.act(t, turn(), turn() === '1' ? { k: 'fold' } : { k: 'check' })
  E.nextCard(t)
  E.act(t, turn(), { k: 'raise', to: 50, c: [1, 0, 0] })
  E.act(t, turn(), { k: 'call', c: [1, 0, 0] })
  while (!h.over) h.due ? E.nextCard(t) : E.act(t, turn(), { k: 'check' })
  const id = h.over.win, held: E.Chips = [1, 0, 0]
  expect(h.over.got[id]).toEqual([2, 0, 3])
  expect(E.stacks(t, '1')).toEqual([0, 4, 20])
  const own = E.player(t, id).has, before = E.total(t), messages: Message[] = []

  const legacyOffer = legacyOffers(room, id, held, messages, h.no).find((o: { at: string }) => o.at === '1')
  expect(legacyOffer.get).toEqual([0, 4, 10])
  expect(legacyOffer.say).toBe('Exchange 1 k<i>→</i>4 r 10 w')
  legacyOffer.act()
  expect(messages).toEqual([{ t: 'swap', with: '1', k: 0, fromWon: h.no }])
  expect(h.over.stacked).toEqual([id])
  expect(E.stacks(t, id)).toEqual(E.plus(E.plus(own, held, -1), legacyOffer.get))
  expect(E.stacks(t, '1')).toEqual([1, 0, 10])
  expect(E.total(t)).toEqual(before)
})

test('owe.short-of-a-colour: the main exchange button shows the actual mixed return', () => {
  const room = roomWith([1, 0, 0], [0, 4, 20])
  const quote = E.changer(room.t, '0', 0)!
  expect(quote.get).toEqual([0, 4, 10])
  const change = source.slice(source.indexOf('const change ='), source.indexOf('function table()'))
  const button = new Function('KINDS', 'stack', 'btn', 'T', 'who', 'esc', `${change}\nreturn change`)(
    ['k', 'r', 'w'], (kind: string) => kind, (_: string, text: string) => text, { with: (who: string) => `Exchange with ${who}` }, (id: string) => id, (s: string) => s
  )
  expect(button(quote)).toBe('<span>Exchange with 1</span><span>k<i>→</i>4r 10w</span>')
  room.take('0', { t: 'swap', with: '1', k: quote.k })
  expect(E.player(room.t, '0').has).toEqual(quote.get)
})

test('exchange.not-possible-goes-back: the heap does not offer a black exchange while a person can make it in round 1', () => {
  const room = roomWith([1, 0, 1], [0, 4, 21]), t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1'])
  t.hand!.pot = [0, 5, 0]
  const offers = legacyOffers(room, '0', [1, 0, 0], [])
  expect(offers.find((o: { at: string }) => o.at === 'pot').ok).toBe(false)
  expect(offers.find((o: { at: string }) => o.at === '1').get).toEqual([0, 4, 10])
  expect(() => room.take('0', { t: 'swap', with: 'pot', k: 0 })).toThrow('none')
})
