import { memo, useContext, useLayoutEffect, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CardBack } from '../draw/CardBack.tsx'
import { CardFace } from '../draw/CardFace.tsx'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import { isRed } from '../draw/rank.ts'
import { CARD_HEIGHT } from '../layout/layout.ts'
import { spotOf } from '../layout/spot.ts'
import { shown } from '../signs/end.ts'
import { comingBack } from '../signs/landings.ts'
import { peekCards } from '../state/peek.ts'
import { liftedChips } from '../state/lifted.ts'
import { carriesCard } from '../state/grip.ts'
import type { Reveal, TableState } from '../state/state.ts'
import { at, whose } from '../things/place.ts'
import { checked } from '../state/checked.ts'
import { HIGH, type Card, type Chip, type Thing } from '../things/thing.ts'
import { aroundOf } from '../state/around.ts'
import { SHIFTS } from '../pace/trips.ts'
import { CallPreview, TableContext, useLayout, useTable } from './context.ts'
import './things.css'

/** Every chip and card there is, each drawn once, in one layer. When one of them changes its place it goes there by itself. */
export function Things() {
  const { extra } = useContext(CallPreview)
  const things = useTable(s => s.things)
  const table = useTable(s => s.table)
  const back = useTable(useShallow(s => comingBack(s, s.target?.place ?? null)))
  const unsaid = useTable(useShallow(liftedChips))
  const privateCards = useTable(useShallow(s => peekCards(s).map(c => c.id)))
  const peek = useTable(s => s.peek)
  const pulling = useTable(s => s.hand?.grip.is === 'peek' && s.hand.moved)
  const pointedCard = useTable(s =>
    s.hand
      ? !s.hand.moved && s.hand.grip.is === 'card'
        ? s.hand.grip.id
        : null
      : s.hover?.is === 'card'
        ? s.hover.id
        : null
  )
  const pointingAtEdges = useTable(s => !s.hand && s.hover?.is === 'peek')
  const reveal = useTable(s => s.reveal)
  const layer = useRef<HTMLDivElement>(null)
  const here = useContext(TableContext)!
  useLayoutEffect(() => {
    const animations = new Set<Animation>()
    const cancel = () => {
      animations.forEach(a => a.cancel())
      animations.clear()
    }
    const unsubscribe = here.table.store.subscribe((now, was) => {
      if (now.soundEpoch !== was.soundEpoch) cancel()
      if (
        document.hidden ||
        matchMedia('(prefers-reduced-motion: reduce)').matches
      )
        return
      const people = checked(was, now)
      if (!people.length) return
      const ids = new Set(
        now.things
          .filter(t => {
            const place = at(t.place)
            const owner = place === 'spots' ? now.table?.me : whose(t.place)
            return (
              people.includes(owner ?? '') &&
              (place === 'stacks' ||
                place === 'hand' ||
                place === 'spots' ||
                place === 'open' ||
                place === 'hidden' ||
                place === 'folded')
            )
          })
          .map(t => t.id)
      )
      for (const element of layer.current?.querySelectorAll<HTMLElement>(
        '.thing'
      ) ?? []) {
        if (!ids.has(element.dataset.id!)) continue
        const animation = element.animate(
          [
            { translate: '0 0', easing: 'ease-out' },
            { translate: '0 -9px', offset: 0.22, easing: 'ease-in' },
            { translate: '0 0', offset: 0.42, easing: 'ease-out' },
            { translate: '0 -6px', offset: 0.62, easing: 'ease-in' },
            { translate: '0 0', offset: 0.8 },
            { translate: '0 0' }
          ],
          { duration: 520 }
        )
        animations.add(animation)
        animation.finished.then(
          () => animations.delete(animation),
          () => animations.delete(animation)
        )
      }
    })
    return () => {
      unsubscribe()
      cancel()
    }
  }, [here.table])
  useLayoutEffect(() => {
    if (reveal) return waitForHands(layer.current, reveal)
  }, [reveal])
  const ends =
    table && reveal?.stage !== 'turning' ? Object.values(shown(table)) : []
  const lifted = new Set(ends.flatMap(hand => hand.lifted))
  const shaded = new Set(ends.flatMap(hand => hand.shaded))
  return (
    <div className="things" ref={layer}>
      {things.map(t => {
        const face = t.is === 'card' ? t.face : null
        return (
          <OneThing
            key={t.id}
            thing={t}
            raised={
              face === null
                ? back.includes(t.id) ||
                  unsaid.includes(t.id) ||
                  (t.place === `stacks:${table?.me}` && extra.includes(t.id))
                : lifted.has(face)
            }
            shaded={face !== null && shaded.has(face)}
            privatePeek={privateCards.includes(t.id)}
            peek={privateCards.includes(t.id) ? peek : 0}
            pointingAtEdges={pointingAtEdges && privateCards.includes(t.id)}
            hovered={pointedCard === t.id}
            pulling={pulling && privateCards.includes(t.id)}
          />
        )
      })}
    </div>
  )
}

interface OneThingProps {
  thing: Thing
  raised: boolean
  shaded: boolean
  privatePeek: boolean
  peek: number
  pulling: boolean
  hovered: boolean
  pointingAtEdges: boolean
}
const OneThing = memo(function OneThing(props: OneThingProps) {
  const { thing, raised, shaded } = props
  const layout = useLayout()
  const trip = useTable(s => s.trips.get(thing.id))
  const snap = useTable(s => s.snap)
  const spot = useTable(
    useShallow(s => spotOf(layout, thing, aroundOf(s, thing, raised)))
  )
  const isHeld = useTable(s => holds(s.hand, thing))
  // Everything is drawn as large as it is in front of you, and scaled down where it lies further away.
  const full = thing.is === 'chip' ? layout.mine.stacks : layout.mine.open
  const middleX = full.size / 2
  const middleY = middleX * CARD_HEIGHT
  const turn =
    spot.turn === undefined
      ? ''
      : ` translate(${middleX}px, ${middleY}px) rotate(${spot.turn}deg) translate(${-middleX}px, ${-middleY}px)`
  const style: React.CSSProperties = {
    width: full.size,
    transform: `translate(${spot.x}px, ${spot.y}px) scale(${spot.width / full.size})${turn}`,
    zIndex: trip ? spot.z + 1000 : spot.z,
    transitionDuration: snap
      ? '0ms'
      : trip
        ? `${trip.ms}ms`
        : isHeld
          ? '0ms'
          : `var(--rest-shift, ${SHIFTS}ms)`,
    transitionDelay: `${trip?.delay ?? 0}ms`
  }
  return (
    <div
      className="thing"
      data-id={thing.id}
      data-at={at(thing.place)}
      data-returning={trip?.returning || undefined}
      data-shaded={shaded}
      data-snap={snap}
      style={style}
    >
      {thing.is === 'chip' ? (
        <ChipOnTable chip={thing} flies={!!trip} />
      ) : (
        <CardOnTable
          card={thing}
          covered={!!trip?.covered}
          privatePeek={props.privatePeek}
          peek={props.peek}
          pulling={props.pulling}
          hovered={props.hovered}
          pointingAtEdges={props.pointingAtEdges}
        />
      )}
    </div>
  )
})
const holds = (hand: TableState['hand'], thing: Thing) =>
  thing.place === 'fingers' || (!!hand && carriesCard(hand, thing.id))

function ChipOnTable({ chip, flies }: { chip: Chip; flies: boolean }) {
  const piled = at(chip.place) === 'heap' || at(chip.place) === 'won'
  const first = chip.spot % HIGH === 0
  return (
    <ChipPicture
      kind={chip.kind}
      turn={Number(chip.id.slice(chip.kind.length))}
      shadow={piled || first || flies}
    />
  )
}

interface CardOnTableProps {
  card: Card
  covered: boolean
  privatePeek: boolean
  peek: number
  pulling: boolean
  hovered: boolean
  pointingAtEdges: boolean
}

function CardOnTable({
  card,
  covered,
  privatePeek,
  peek,
  pulling,
  hovered,
  pointingAtEdges
}: CardOnTableProps) {
  const { bigLetters } = useLayout()
  const me = useTable(s => s.table?.me)
  const facesYou = card.place === `hand:${me}` || card.place === 'spots'
  const showsFace = card.face !== null && !covered && (card.up || facesYou)
  const edge = privatePeek && !covered && card.face !== null && !showsFace
  const color = card.face !== null && isRed(card.face) ? 'red' : 'black'
  return (
    <div
      className="card-surface"
      data-private-peek={edge}
      data-pulling={pulling}
      data-hovered={hovered}
      data-pointing-at-edges={edge && pointingAtEdges}
      style={{ '--peel': edge ? peek : 0 } as React.CSSProperties}
    >
      <div className="card" data-side={showsFace ? 'face' : 'back'}>
        <div className="back">
          <CardBack />
        </div>
        {card.face !== null && (
          <div className={`face ${color}`}>
            <CardFace card={card.face} big={bigLetters} />
          </div>
        )}
      </div>
      {edge && (
        <div className={`peeled-edge ${color}`}>
          <CardFace card={card.face} big={bigLetters} />
        </div>
      )}
    </div>
  )
}

/** Each stage ends when the browser has presented the cards at rest. Styles can
 * cancel or stall a transition. In that case the state can put the cards at rest. */
function waitForHands(layer: HTMLElement | null, reveal: Reveal): () => void {
  let active = true
  let frame = 0
  let settledFrame = false
  let guard: ReturnType<typeof setTimeout> | undefined
  const finish = (as: Parameters<Reveal['finish']>[0]) => {
    if (!active) return
    active = false
    clearTimeout(guard)
    reveal.finish(as)
  }
  function lookAway() {
    if (document.hidden) finish('look away')
  }
  function check() {
    if (!active) return
    if (document.hidden) return finish('look away')
    const cards = reveal.cards.map(id =>
      layer?.querySelector<HTMLElement>(`[data-id="${id}"]`)
    )
    // Reading styles first makes the browser calculate the newly applied sides.
    const returning = reveal.stage === 'gathered' || reveal.stage === 'joined'
    // Reduced motion can finish the transform before the trip has landed.
    // A slow browser can do the opposite. Wait for both.
    if (returning && cards.some(c => c?.hasAttribute('data-returning'))) {
      frame = requestAnimationFrame(check)
      return
    }
    const readable = returning ? cards.map(backRead) : cards.map(faceRead)
    const moving = cards.flatMap(c =>
      (c?.getAnimations({ subtree: true }) ?? []).filter(
        a =>
          a instanceof CSSTransition &&
          (a.transitionProperty === 'transform' ||
            a.transitionProperty === 'visibility' ||
            (reveal.stage === 'marking' &&
              a.transitionProperty === 'filter')) &&
          a.playState !== 'finished' &&
          a.playState !== 'idle'
      )
    )
    if (!moving.length) {
      if (!readable.every(Boolean)) return finish('snap')
      // rAF runs before painting. Let the settled cards and names be presented
      // before moving to the next stage or starting the reading interval.
      if (settledFrame) return finish('readable')
      settledFrame = true
      frame = requestAnimationFrame(check)
      return
    }
    settledFrame = false
    if (moving.some(a => a.playState === 'paused')) return finish('snap')
    // Pausing a transition does not settle its finished promise. Allow it
    // an extra full transition interval, then present the faces at rest.
    const longest = Math.max(
      ...moving.map(a => Number(a.effect?.getComputedTiming().endTime ?? 0))
    )
    guard = setTimeout(
      () => finish(document.hidden ? 'look away' : 'snap'),
      Number.isFinite(longest) ? longest * 2 : 0
    )
    // Cancellation settles the promise too, possibly leaving a new transition.
    void Promise.allSettled(moving.map(a => a.finished)).then(() => {
      clearTimeout(guard)
      if (active) frame = requestAnimationFrame(check)
    })
  }
  document.addEventListener('visibilitychange', lookAway)
  if (document.hidden) lookAway()
  else frame = requestAnimationFrame(check)
  return () => {
    active = false
    cancelAnimationFrame(frame)
    clearTimeout(guard)
    document.removeEventListener('visibilitychange', lookAway)
  }
}

function backRead(thing: HTMLElement | null | undefined) {
  const card = thing?.querySelector<HTMLElement>('.card')
  const back = card?.querySelector('.back')
  return (
    card?.dataset.side === 'back' &&
    !!back &&
    getComputedStyle(back).visibility === 'visible'
  )
}

function faceRead(thing: HTMLElement | null | undefined): boolean {
  const card = thing?.querySelector<HTMLElement>('.card')
  const face = card?.querySelector('.face')
  const back = card?.querySelector('.back')
  if (!card || !face || !back || card.dataset.side !== 'face') return false
  const { transform } = getComputedStyle(card)
  return (
    getComputedStyle(face).visibility === 'visible' &&
    getComputedStyle(back).visibility === 'hidden' &&
    (transform === 'none' || new DOMMatrixReadOnly(transform).m11 >= 0.999)
  )
}
