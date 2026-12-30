// Moves cards to where the table says they lie. A card that lies there already stays; one of that person's own is taken before one
// off the deck; and what's left over goes back to the deck.
import { at } from './place.ts'
import { cardsSaid, isAt, type CardSaid, type Said } from './said.ts'
import { free, isCard, type Card, type Things } from './thing.ts'

export function settleCards(things: Things, table: Said): Map<string, Card> {
  const cards = things.filter(isCard)
  const next = new Map<string, Card>()
  const used = new Set<string>()
  const put = (c: Card, to: CardSaid) => {
    used.add(c.id)
    // Once you know which card it is, you go on knowing it.
    const face = to.face ?? c.face
    if (
      c.place !== to.place ||
      c.spot !== to.spot ||
      c.face !== face ||
      c.up !== to.up
    )
      next.set(c.id, { ...c, ...to, face })
  }
  const deck = cards
    .filter(c => c.place === 'deck')
    .sort((a, b) => b.spot - a.spot)
  const people = inDealingOrder(table, things).map(([id, said]) => ({
    said: unsaid(said, cards, id, table.me),
    own: cards.filter(isAt(id, table.me))
  }))
  const open: CardSaid[] = []
  for (const { said, own } of people) {
    let left = said
    for (const fits of [lies, same, unknown])
      left = left.filter(to => !take(own, used, put, to, fits(to)))
    open.push(...left)
  }
  // What's left comes off the deck, once round the table and then again.
  open.sort((a, b) => a.spot - b.spot).forEach(to => put(deck.shift()!, to))

  const back = cards.filter(c => c.place !== 'deck' && !used.has(c.id))
  const taken = cards
    .filter(c => c.place === 'deck' && !used.has(c.id))
    .map(c => c.spot)
  const spots = free(taken, back.length)
  back.forEach((c, i) =>
    next.set(c.id, {
      ...c,
      place: 'deck',
      spot: spots[i],
      face: null,
      up: false
    })
  )
  return next
}

/** Clockwise from whoever gets the first card. */
function inDealingOrder(table: Said, things: Things) {
  const people = [...cardsSaid(table, things)]
  const first = people.findIndex(([id]) => id === table.hand?.first)
  return [...people.slice(first), ...people.slice(0, first)]
}

function take(
  own: Card[],
  used: Set<string>,
  put: (c: Card, to: CardSaid) => void,
  to: CardSaid,
  fits: (c: Card) => boolean
) {
  const c = own.find(c => !used.has(c.id) && fits(c))
  if (c) put(c, to)
  return !!c
}
// Which of somebody's own cards it is: the one lying there, or the one with that face, or one nobody has seen yet.
const unknown = (to: CardSaid) => (c: Card) =>
  c.face === null || to.face === null
const same = (to: CardSaid) => (c: Card) =>
  c.face !== null && c.face === to.face
const lies = (to: CardSaid) => (c: Card) =>
  c.place === to.place &&
  c.spot === to.spot &&
  (c.face === to.face || unknown(to)(c))

/** While you choose, two of your four may lie in the spots. The table still says they're in your hand, and there they are for the others. */
function unsaid(
  said: CardSaid[],
  cards: Card[],
  id: string,
  me: string | null
): CardSaid[] {
  if (id !== me || !said.some(c => at(c.place) === 'hand')) return said
  return said.map(to => {
    const c = cards.find(c => c.place === 'spots' && c.face === to.face)
    return c ? { ...to, place: 'spots', spot: c.spot } : to
  })
}
