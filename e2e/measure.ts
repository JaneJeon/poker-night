// Runs in the page, and says what's wrong with the way things lie: something sticks out of the screen, a word is cut off, or a word
// or number lies on another word, a card or a chip.
export function measure() {
  type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  const W = innerWidth
  const H = innerHeight
  const out: string[] = []
  const all = (s: string) => [...document.querySelectorAll<HTMLElement>(s)]
  const seen = (e: HTMLElement) => {
    const r = e.getBoundingClientRect()
    return (
      r.width > 1 &&
      r.height > 1 &&
      +getComputedStyle(e).opacity > 0.05 &&
      !e.closest('.next0,#air,.edge,.back')
    )
  }
  const name = (e: HTMLElement) =>
    (
      e.querySelector<HTMLElement>('.button-label')?.innerText ||
      e.innerText ||
      e.getAttribute('aria-label') ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 26) ||
    e.getAttribute('class') ||
    e.tagName
  const text = (e: HTMLElement) => {
    const r = document.createRange()
    r.selectNodeContents(e)
    return r.getBoundingClientRect()
  }
  const over = (a: Box, b: Box) =>
    Math.min(
      Math.min(a.right, b.right) - Math.max(a.left, b.left),
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
    )

  const things = [
    ...all('.cards li>.card:not(.back,.edge),.cards li>.back')
      .filter(e => !(e.matches('.back') && e.nextElementSibling))
      .map(e => ({ kind: 'card', e, r: e.getBoundingClientRect() })),
    ...all('.stock .stack,.bets .stack,.heap .stack')
      .filter(seen)
      .map(e => ({ kind: 'chips', e, r: e.getBoundingClientRect() }))
  ]
  const words = all(
    'h1,h2,.cnt,.word,.cost,.say b,.say small,.sum,.round,.did,.lead,.bar button,.send,.strip .text-button,.icon-button,.small,.seat :is(p:not(.own),label,input,button),.door :is(p.trouble,button),.people :is(b,small),.over1'
  )
    .filter(seen)
    .map(e => ({
      kind: 'word',
      e,
      r: e.matches('button,input,h2') ? e.getBoundingClientRect() : text(e)
    }))

  for (const { kind, e, r } of [...things, ...words])
    if (Math.max(-r.left, r.right - W, -r.top, r.bottom - H) > 1.5)
      out.push(`${kind} "${name(e)}" sticks out`)
  for (const e of all('.bar button,.seat button,.ways button')) {
    const r = text(e)
    const o = e.getBoundingClientRect()
    if (Math.max(o.left - r.left, r.right - o.right) > 1)
      out.push(`button "${name(e)}" is too small for its text`)
  }

  // A card or a chip you're meant to touch is big enough to touch, and nobody's cards are too small to read.
  const mine = all('.me .cards li>:last-child').find(
    e => e.offsetWidth && e.offsetWidth < Math.min(W * 0.17, 84)
  )
  if (mine) out.push(`your cards are only ${mine.offsetWidth} wide`)
  const theirs = all('.rival .card').find(e => e.offsetWidth < 38)
  if (theirs) out.push(`somebody's cards are only ${theirs.offsetWidth} wide`)
  if (all('.purse .stack').some(e => e.getBoundingClientRect().width < 34))
    out.push('your chips are too small to touch')

  // While you hold cards your turn can come, so the paper is over the others' part of the table then, not over yours.
  const paper = document.querySelector('[role=dialog]')?.getBoundingClientRect()
  const place = document.querySelector('.me')?.getBoundingClientRect()
  const holdsCards = !!document.querySelector('.me .cards li')
  if (paper && place && holdsCards && over(paper, place) > 2)
    out.push(
      `the paper lies ${Math.round(paper.bottom - place.top)} over your own place`
    )

  // The paper can have more lines than fit above the player's place. Other menu contents still fit without scrolling.
  const hidden = all('.scrolls').find(
    e => !e.querySelector('.paper') && e.scrollHeight > e.clientHeight
  )
  if (hidden)
    out.push(
      `${hidden.scrollHeight - hidden.clientHeight} of the menu is cut off`
    )

  // Whoever types their name can see it.
  const field = all('.seat input').find(
    e => e.offsetWidth < Math.min(W * 0.5, 220)
  )
  if (field) out.push(`the name field is only ${field.offsetWidth} wide`)

  words.forEach(({ e, r }, i) => {
    for (const { e: f, r: s } of words.slice(i + 1))
      if (
        !e.contains(f) &&
        !f.contains(e) &&
        !f.closest('.languages') &&
        !e.closest('[role=dialog]') === !f.closest('[role=dialog]') &&
        over(r, s) > 2.5
      )
        out.push(`"${name(e)}" and "${name(f)}" lie on each other`)
    if (
      e.matches('button,h1') ||
      (document.querySelector('.fan') && e.matches('.cnt'))
    )
      return
    const letters = {
      left: r.left,
      right: r.right,
      top: r.top + r.height * 0.18,
      bottom: r.bottom - r.height * 0.18
    }
    const under = things.find(({ r: s }) => over(letters, s) > 3)
    if (under)
      out.push(
        `"${name(e)}" lies on ${under.kind === 'card' ? 'a card' : 'chips'}`
      )
  })
  return [...new Set(out)]
}
