// What can be measured about a piece, so that nobody has to see it.
import { expect } from 'storybook/test'

/** The capital letters stand in the middle of the face, not the box the font puts round them. */
export async function expectCentred(button: Element) {
  await document.fonts.ready
  const text = document.createRange()
  text.selectNodeContents(button)
  const words = text.getBoundingClientRect()
  const face = button.getBoundingClientRect()
  const { font } = getComputedStyle(button)
  const pen = document.createElement('canvas').getContext('2d')!
  pen.font = font
  const letters = pen.measureText('H')
  const baseline = words.top + letters.fontBoundingBoxAscent
  const middle = baseline - letters.actualBoundingBoxAscent / 2
  const sideways = words.left + words.width / 2 - (face.left + face.width / 2)
  const down = middle - (face.top + face.height / 2)
  console.log(
    'CENTRE',
    JSON.stringify({
      font,
      words: [words.top, words.height],
      face: [face.top, face.height],
      h: letters.actualBoundingBoxAscent,
      box: letters.fontBoundingBoxAscent,
      below: letters.fontBoundingBoxDescent,
      down
    })
  )
  await expect(sideways).toBeCloseTo(0, 0)
  await expect(down).toBeCloseTo(0, 0)
}

/** A block with coloured ends has the same colour all the way round. */
export async function expectEdgeLikeEnds(block: Element) {
  const style = getComputedStyle(block)
  const colours = [
    style.borderTopColor,
    style.borderRightColor,
    style.borderBottomColor,
    style.borderLeftColor
  ]
  await expect(new Set(colours).size).toBe(1)
}

const FINGER = 44
export async function expectRoomForAFinger(target: Element) {
  const { width, height } = target.getBoundingClientRect()
  await expect(Math.min(width, height)).toBeGreaterThanOrEqual(FINGER)
}
