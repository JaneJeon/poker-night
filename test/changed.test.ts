import { expect, test } from 'bun:test'
import { alone, isSame } from './changed.ts'

const d = (device: string, n: number) => ({
  device,
  differ: Array(n).fill('01.png')
})
test('another place, another look or one piece less is a change, and a pixel isn’t', () => {
  const chip = ['SVG|stack', 10, 20, 30, 40] as [
    string,
    number,
    number,
    number,
    number
  ]
  expect(isSame([chip], [['SVG|stack', 11, 20, 30, 40]])).toBe(true)
  expect(isSame([chip], [['SVG|stack', 20, 20, 30, 40]])).toBe(false)
  expect(isSame([chip], [['SVG|coin', 10, 20, 30, 40]])).toBe(false)
  expect(isSame([chip, chip], [chip])).toBe(false)
})
test('a change on one device only is noticed', () => {
  expect(alone([d('laptop', 14), d('phone', 0)])).toBe('laptop')
  expect(alone([d('laptop', 0), d('phone', 3)])).toBe('phone')
})
test('on both, on none, or with nothing to compare it to, there’s nothing to ask', () => {
  expect(alone([d('laptop', 14), d('phone', 1)])).toBe('')
  expect(alone([d('laptop', 0), d('phone', 0)])).toBe('')
  expect(alone([d('laptop', 14)])).toBe('')
})
