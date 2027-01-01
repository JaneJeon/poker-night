import { expect, it } from 'vitest'
import { requireSameStartingData } from '../../scripts/gallery-data.ts'

const picture = '402-screens-table--raised-bet-to-call.png'
const original = JSON.stringify({ bet: 4, high: 12 }, null, 2)

it('compares starting game data before accepting a pair of pictures', () => {
  expect(() =>
    requireSameStartingData(picture, original, original)
  ).not.toThrow()
  expect(() =>
    requireSameStartingData(picture, undefined, undefined)
  ).not.toThrow()
  expect(() => requireSameStartingData(picture, original, undefined)).toThrow(
    'Only one revision captured starting game data for ' + picture
  )
  expect(() =>
    requireSameStartingData(
      picture,
      original,
      JSON.stringify({ bet: 4, high: 14 }, null, 2)
    )
  ).toThrow(
    'Starting game data differs for ' +
      picture +
      ' at line 3.\nBefore:   "high": 12\nAfter:   "high": 14'
  )
})
