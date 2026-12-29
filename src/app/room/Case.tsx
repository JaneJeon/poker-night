import { useEffect, useRef, type PointerEvent } from 'react'
import { caseIllustration } from '../../case.ts'

const art = { __html: caseIllustration(true) }
const RETURN = 260

interface Held {
  item: SVGGElement
  home: SVGElement
  before: ChildNode | null
  svg: SVGSVGElement
  pointer: number | null
  start: DOMPoint
  above: number
  returning?: Animation
}

/** The title's case is separate from every room. Its contents can only come back here. */
export function Case() {
  const held = useRef<Held | null>(null)

  function restore(hand: Held) {
    if (held.current !== hand) return
    hand.home.insertBefore(hand.item, hand.before)
    hand.home.removeAttribute('data-case-open')
    hand.item.removeAttribute('data-case-held')
    hand.item.style.removeProperty('transform')
    hand.returning?.cancel()
    held.current = null
  }

  function putBack(pointer: number) {
    const hand = held.current
    if (!hand || hand.pointer !== pointer) return
    hand.pointer = null
    if (!hand.item.style.transform) return restore(hand)
    hand.returning = hand.item.animate(
      [
        { transform: hand.item.style.transform },
        { transform: 'translate(0px, 0px)' }
      ],
      { duration: RETURN, easing: 'ease-out', fill: 'forwards' }
    )
    hand.returning.onfinish = () => restore(hand)
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const hand = held.current
    if (!hand || hand.pointer !== e.pointerId) return
    const at = point(hand.svg, e.clientX, e.clientY - hand.above)
    const x = at.x - hand.start.x
    const y = at.y - hand.start.y
    if (!x && !y && !hand.item.style.transform) return
    hand.home.setAttribute('data-case-open', '')
    hand.item.style.transform = `translate(${x}px, ${y}px)`
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button || held.current || !(e.target instanceof Element)) return
    const item = e.target.closest<SVGGElement>('[data-case-item]')
    const svg = item?.ownerSVGElement
    const home = item?.parentElement as SVGElement | null
    if (!item || !svg || !home) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current = {
      item,
      home,
      before: item.nextSibling,
      svg,
      pointer: e.pointerId,
      start: point(svg, e.clientX, e.clientY),
      // As on the playing table, keep a chip above the fingertip so it can be seen.
      above:
        e.pointerType === 'touch' && item.dataset.caseItem === 'chip' ? 54 : 0
    }
    item.setAttribute('data-case-held', '')
    svg.append(item)
    move(e)
  }

  useEffect(() => {
    function lookAway() {
      const hand = held.current
      if (document.hidden && hand) restore(hand)
    }
    document.addEventListener('visibilitychange', lookAway)
    return () => {
      document.removeEventListener('visibilitychange', lookAway)
      const hand = held.current
      if (hand) restore(hand)
    }
  }, [])

  return (
    <div
      className="case-art"
      dangerouslySetInnerHTML={art}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={e => {
        move(e)
        putBack(e.pointerId)
      }}
      onPointerCancel={e => putBack(e.pointerId)}
      onLostPointerCapture={e => putBack(e.pointerId)}
      onContextMenu={e => e.preventDefault()}
    />
  )
}

function point(svg: SVGSVGElement, x: number, y: number) {
  return new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()!.inverse())
}
