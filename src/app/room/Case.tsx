import { useEffect, useRef, type PointerEvent } from 'react'
import { BOX, CASE } from './case-picture.ts'

const picture = { __html: CASE }
const FALL = 260 // milliseconds until what you let go of is back in its place

interface Held {
  item: SVGGElement
  home: Element
  /** What it lies on or under at home. */
  before: ChildNode | null
  pointer: number | null
  from: DOMPoint
  /** How far above the fingertip it's held, so that you can see it. */
  above: number
  falling?: Animation
}

/** The family's own case, open. The front chip of a row and the top card of the deck come with your hand, and go back when you let go. */
export function Case() {
  const held = useRef<Held | null>(null)
  const hand = useRef<SVGSVGElement>(null)

  function putBack(it: Held) {
    if (held.current !== it) return
    held.current = null
    it.home.insertBefore(it.item, it.before)
    it.home.removeAttribute('data-open')
    it.item.style.removeProperty('transform')
    it.falling?.cancel()
  }

  function take(e: PointerEvent) {
    const item = (e.target as Element).closest<SVGGElement>('[data-item]')
    if (e.button || held.current || !item || !hand.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const home = item.parentElement!
    held.current = {
      item,
      home,
      before: item.nextSibling,
      pointer: e.pointerId,
      from: inPicture(hand.current, e.clientX, e.clientY),
      above: e.pointerType === 'touch' && item.dataset.item === 'chip' ? 54 : 0
    }
    home.setAttribute('data-open', '')
    hand.current.append(item)
    carry(e)
  }

  function carry(e: PointerEvent) {
    const it = held.current
    if (it?.pointer !== e.pointerId || !hand.current) return
    const at = inPicture(hand.current, e.clientX, e.clientY - it.above)
    it.item.style.transform = `translate(${at.x - it.from.x}px, ${at.y - it.from.y}px)`
  }

  function letGo(e: PointerEvent) {
    const it = held.current
    if (it?.pointer !== e.pointerId) return
    it.pointer = null
    it.falling = it.item.animate(
      [
        { transform: it.item.style.transform },
        { transform: 'translate(0px, 0px)' }
      ],
      { duration: FALL, easing: 'ease-out', fill: 'forwards' }
    )
    it.falling.onfinish = () => putBack(it)
  }

  useEffect(() => {
    function lookAway() {
      if (document.hidden && held.current) putBack(held.current)
    }
    document.addEventListener('visibilitychange', lookAway)
    return () => document.removeEventListener('visibilitychange', lookAway)
  }, [])

  return (
    <div
      className="case-inside"
      aria-hidden="true"
      onPointerDown={take}
      onPointerMove={carry}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onContextMenu={e => e.preventDefault()}
    >
      <svg {...BOX} className="case-things" dangerouslySetInnerHTML={picture} />
      <svg {...BOX} className="case-hand" ref={hand} />
    </div>
  )
}

const inPicture = (svg: SVGSVGElement, x: number, y: number) =>
  new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()!.inverse())
