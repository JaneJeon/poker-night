import { expect, it } from 'vitest'
import {
  layOut,
  stackFromTop,
  take,
  takeBack
} from '../../src/app/things/hand.ts'
import { changed, chipsIn, unpacked } from '../../src/app/things/thing.ts'

it('stack.keeps-its-spot: a chip taken back from the cloth rests on its own stack', () => {
  const all = unpacked()
  const whites = chipsIn(all, 'case', 'white').slice(0, 20)
  const initial = changed(
    all,
    new Map(whites.map(c => [c.id, { ...c, place: 'stacks:me' as const }]))
  )
  const right = stackFromTop(initial, 'me', 'white', 1)
  const selected = stackFromTop(initial, 'me', 'white', 0).slice(0, 3)
  let things = layOut(take(initial, selected))
  for (let height = 8; height <= 10; height++) {
    const before = things
    things = takeBack(things, 'me', 'white')
    const left = stackFromTop(things, 'me', 'white', 0)
    expect(left.map(c => c.spot)).toEqual(
      Array.from({ length: height }, (_, i) => height - 1 - i)
    )
    expect(stackFromTop(things, 'me', 'white', 1)).toEqual(right)
    expect(things.filter((c, i) => c !== before[i])).toHaveLength(1)
  }
})
