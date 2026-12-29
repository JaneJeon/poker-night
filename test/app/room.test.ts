// The screens around the table, drawn to text in both languages: what stands on each, without a browser. What happens when
// something is pressed is tried in the stories. Each test carries the name of its line in docs/EXPECTATIONS.md.
import { createElement, type ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import {
  Corner,
  CornerContents,
  CornerSign
} from '../../src/app/room/Corner.tsx'
import { Door, NAME_LENGTH } from '../../src/app/room/Door.tsx'
import { Paper, type PaperLine } from '../../src/app/room/Paper.tsx'
import { Sealed } from '../../src/app/room/Sealed.tsx'
import { Title } from '../../src/app/room/Title.tsx'
import { makeRoom } from '../../src/app/room/navigation.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import { Room } from '../../src/room.ts'
import { roomNow } from '../../src/room-now.ts'
import { leave } from '../../src/engine.ts'
import { signed } from '../../src/app/words/room-words.ts'

const nothing = () => {}
const BOTH = [
  ['English', en.room],
  ['Korean', ko.room]
] as const
/** What a person could read on it, tags left out. */
const read = (html: string) =>
  html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
const buttons = (html: string) =>
  [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map(m =>
    read(m[1]).trim()
  )

const LINES: PaperLine[] = [
  { id: 'a', name: 'Ann', here: true, chips: 270, net: -80 },
  { id: 'b', name: 'Ben', here: false, chips: 370, net: 120 },
  { id: 'c', name: 'Cleo', here: false, chips: 260, putAway: true, net: -40 }
]

describe.each(BOTH)('the title, in %s', (_, words) => {
  const title = (props: Partial<ComponentProps<typeof Title>> = {}) =>
    renderToStaticMarkup(
      createElement(Title, {
        words,
        language: 'en',
        onLanguage: nothing,
        rooms: [],
        onOpen: nothing,
        onMake: nothing,
        onSinglePlayer: nothing,
        ...props
      })
    )
  it('title.is-their-case: a new room and single player are always there', () => {
    expect(buttons(title())).toEqual(
      expect.arrayContaining([words.makeRoom, words.singlePlayer])
    )
    expect(title()).toContain('class="open"')
    expect(title()).toContain('href="#back"')
  })
  it('title.lists-your-rooms: each room this device has a place in stands there, named by who sits in it, the newest first', () => {
    const rooms = [
      { key: 'k1', names: ['Ann', 'Ben'] },
      { key: 'k2', names: [] }
    ]
    const all = buttons(title({ rooms }))
    const first = all.indexOf(words.backTo(['Ann', 'Ben']))
    expect(first).toBeGreaterThanOrEqual(0)
    expect(all.indexOf(words.backToYourRoom)).toBeGreaterThan(first)
    expect(all.indexOf(words.makeRoom)).toBeGreaterThan(first)
  })
  it('title.lists-room-results: active rooms lead and sealed rooms offer results', () => {
    const rooms = [
      { key: 'k1', names: ['Ann'], over: true },
      { key: 'k2', names: ['Ben'] },
      { key: 'k3', names: [], over: true }
    ]
    const html = title({ rooms })
    expect(buttons(html).slice(2)).toEqual([
      words.backTo(['Ben']),
      words.makeRoom,
      words.singlePlayer,
      `Ann · ${words.roomResults}`,
      words.roomResults
    ])
    expect(
      buttons(title({ rooms: rooms.filter(room => room.over) })).slice(2)
    ).toEqual([
      words.makeRoom,
      words.singlePlayer,
      `Ann · ${words.roomResults}`,
      words.roomResults
    ])
  })
  it('language.before-sitting: both languages can be chosen before you have a name or a place', () => {
    expect(buttons(title())).toEqual(
      expect.arrayContaining(['한국어', 'English'])
    )
  })
  it('room.link-leads-to-door: a link to a room that isn’t there says so in plain words', () => {
    expect(read(title({ roomIsGone: true }))).toContain(words.roomIsGone)
    expect(read(title())).not.toContain(words.roomIsGone)
    const busy = read(title({ roomIsBusy: true }))
    expect(busy).toContain(words.roomIsBusy)
    expect(busy).not.toContain(words.roomIsGone)
  })
})

describe.each(BOTH)('the door, in %s', (_, words) => {
  const people = [
    { id: 'a', name: 'Ann', here: true },
    { id: 'b', name: 'Ben', here: false }
  ]
  const door = (props: Partial<ComponentProps<typeof Door>> = {}) =>
    renderToStaticMarkup(
      createElement(Door, {
        words,
        people,
        full: false,
        onSitDown: nothing,
        onThatsMe: nothing,
        onBack: nothing,
        ...props
      })
    )
  it('room.link-leads-to-door: it shows who sits there and who is not here', () => {
    const seen = read(door())
    expect(seen).toContain(`Ann ${words.here}`)
    expect(seen.split(words.freePlace)).toHaveLength(3)
    expect(seen).toContain(`Ben ${words.away}`)
  })
  it('door.two-ways-in: sitting down under a new name and taking back a place are apart', () => {
    const html = door()
    expect(html).toContain('<input')
    expect(buttons(html)).toEqual([words.sitDown, 'Ben'])
    expect(read(html)).toContain(words.wasHereBefore)
  })
  it('place.take-back-when-not-here: only a place whose person is not here can be taken back', () => {
    expect(buttons(door())).not.toContain('Ann')
    expect(buttons(door({ was: 'a' }))).toContain('Ann')
  })
  it('name.always-fits: a name can’t be typed longer than fits everywhere', () => {
    expect(door()).toContain(`maxLength="${NAME_LENGTH}"`)
  })
  it('name.one-of-each: a name somebody here already has is refused in words', () => {
    expect(read(door({ nameIsTaken: true }))).toContain(words.nameIsTaken)
  })
  it('room.full-says-so: a full room says so, offers no name field, and shows nothing of the game', () => {
    const html = door({ full: true })
    expect(read(html)).toContain(words.allPlacesTaken)
    expect(html).not.toContain('<input')
    expect(buttons(html)).toEqual(['Ben', words.leave])
  })
})

describe.each(BOTH)('the paper, in %s', (_, words) => {
  const paper = (props: Partial<ComponentProps<typeof Paper>> = {}) =>
    renderToStaticMarkup(
      createElement(Paper, {
        words,
        heading: words.wonSoFar,
        lines: LINES,
        ...props
      })
    )
  it('paper.line-says: the line shows what they have or got up with and how far they are up or down', () => {
    const seen = read(paper())
    expect(seen).toContain(`Ben ${words.away} ${words.hasNow(370)} +120`)
    expect(seen).toContain(`Cleo ${words.gotUpWith(260)} −40`)
    expect(seen).toContain(`Ann ${words.hasNow(270)} −80`)
  })
  it('paper.one-line-each: one line for each person, the best first', () => {
    const seen = read(paper())
    expect(seen.indexOf('Ben')).toBeLessThan(seen.indexOf('Cleo'))
    expect(seen.indexOf('Cleo')).toBeLessThan(seen.indexOf('Ann'))
    expect(paper().match(/<li>/g)).toHaveLength(3)
  })
  it('paper.nobody-owes: a loan is said once, and nothing says anybody owes', () => {
    const loans = [{ from: 'b', to: 'a', n: 50 }]
    expect(read(paper({ loans }))).toContain(words.borrowed('Ben', 'Ann', 50))
  })
  it('paper.writes-itself: nothing on it can be pressed or typed in', () => {
    expect(paper()).not.toMatch(/<button|<input/)
  })
})

describe.each(BOTH)('a sealed room, in %s', (_, words) => {
  const sealed = renderToStaticMarkup(
    createElement(Sealed, {
      words,
      language: 'ko',
      onLanguage: nothing,
      lines: LINES,
      onPlayAgain: nothing,
      onLeave: nothing
    })
  )
  it('room.sealed-stays-as-it-ended: it shows the paper as it was sealed', () => {
    expect(read(sealed)).toContain(words.itsOver)
    expect(read(sealed)).toContain('Ben')
    expect(read(sealed)).toContain('+120')
  })
  it('room.sealed-leads-to-one-next-room: it offers one way on', () => {
    expect(buttons(sealed).filter(b => b === words.playAgain)).toHaveLength(1)
  })
})

describe.each(BOTH)('the corner, in %s', (_, words) => {
  const corner = (props: Partial<ComponentProps<typeof Corner>> = {}) =>
    renderToStaticMarkup(
      createElement(CornerContents, {
        words,
        isOpen: true,
        onOpenChange: nothing,
        language: 'en',
        onLanguage: nothing,
        lines: LINES,
        me: 'a',
        singlePlayer: false,
        holdsCards: false,
        onSendLink: nothing,
        onStartAfresh: nothing,
        onLeave: nothing,
        ...props
      })
    )
  it('strip.corner-is-three-lines: the sign that opens it is three lines with no word on it', () => {
    const sign = renderToStaticMarkup(
      createElement(CornerSign, { words, onPress: nothing })
    )
    expect(read(sign).trim()).toBe('')
    expect(sign).toContain('M3 6h18M3 12h18M3 18h18')
    expect(sign).toContain(`aria-label="${words.corner}"`)
  })
  it('corner.what-it-holds: the paper, the link, the order of hands, the language, and the way out', () => {
    const html = corner()
    expect(read(html)).toContain(words.wonSoFar)
    expect(read(html)).toContain(words.orderOfHands)
    expect(buttons(html)).toEqual([
      words.close,
      words.sendLink,
      '한국어',
      'English',
      words.leave
    ])
  })
  it('corner.nothing-else, corner.no-sit-out, corner.no-finish-for-all: nothing else can be pressed in it', () => {
    expect(buttons(corner())).toHaveLength(5)
  })
  it('leave.fold-and-leave-folds: with cards in your hand the way out says that it folds', () => {
    expect(buttons(corner({ holdsCards: true })).at(-1)).toBe(
      words.foldAndLeave
    )
  })
  it('corner.solo: single player has no paper and no link, and can be started afresh', () => {
    const html = corner({ singlePlayer: true, lines: [] })
    expect(read(html)).not.toContain(words.wonSoFar)
    expect(buttons(html)).toEqual([
      words.close,
      '한국어',
      'English',
      words.startAfresh,
      words.leave
    ])
  })
  it('room.send-answers: after sending, the button says the link was copied', () => {
    expect(buttons(corner({ linkCopied: true }))).toContain(words.linkCopied)
  })
})

it('paper.adds-up-to-zero: a line is written with its sign', () => {
  expect([signed(120), signed(-80), signed(0)]).toEqual(['+120', '−80', '0'])
})

it('paper.line-says: the room sends the real chip amount even after a place is freed', () => {
  const room = new Room()
  room.take('one', { t: 'sit', name: 'Ann' })
  room.take('two', { t: 'sit', name: 'Ben' })
  const id = room.playerOf.two
  leave(room.t, id)
  const now = roomNow(room, 'one')
  expect(now.is).toBe('table')
  if (now.is !== 'table') return
  expect(
    now.lines.map(({ name, chips, putAway, net }) => ({
      name,
      chips,
      putAway,
      net
    }))
  ).toEqual([
    { name: 'Ann', chips: 300, putAway: false, net: 0 },
    { name: 'Ben', chips: 300, putAway: true, net: 0 }
  ])
})

it('new room keeps the server’s reason for refusing a room', async () => {
  for (const [body, reason] of [
    [{ no: 'many' }, 'many'],
    [{ no: 'full' }, 'full'],
    [{ no: 'unknown' }, 'lost']
  ] as const) {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(Response.json(body, { status: 429 }))
    )
    try {
      await expect(makeRoom()).rejects.toThrow(reason)
    } finally {
      vi.unstubAllGlobals()
    }
  }
})
