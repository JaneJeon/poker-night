import { wordsIn } from '../src/app/table/words.ts'

/** Read what a player can see. The layout and turn calculations are under test. */
export function tableCheck(
  table: HTMLElement,
  moment: unknown,
  language: unknown
) {
  if (typeof moment !== 'string' || (language !== 'en' && language !== 'ko'))
    throw Error('A table example needs a starting moment and a language.')
  if (moment === 'bot won') {
    const expected = wordsIn(language).you
    const lit = [...table.querySelectorAll('.label.lit')].map(
      e => e.textContent
    )
    return {
      ok: lit.length === 1 && lit[0] === expected,
      message: `The next hand waits for “${expected}”. The lit name is “${lit.join(', ') || 'none'}”.`
    }
  }
  if (moment === 'before deal' || moment === 'raised call') {
    const face = table
      .querySelector('.buttons [data-side=middle] button')
      ?.getBoundingClientRect()
    if (!face?.width)
      return { ok: false, message: 'The middle action is missing.' }
    const offset = face.left + face.width / 2 - innerWidth / 2
    const side = offset < 0 ? 'left' : 'right'
    return {
      ok: Math.abs(offset) < 0.5,
      message:
        Math.abs(offset) < 0.005
          ? 'The middle button is centered.'
          : `The middle button is ${Math.abs(offset).toFixed(2)} CSS pixels ${side} of center.`
    }
  }
  return null
}
