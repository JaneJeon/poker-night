// A small amount of drift and turn for each card, in the order it is collected.
export function returnOffset(spot: number, size: number) {
  return {
    x: ((spot % 3) - 1) * size * 0.045,
    y: ((Math.floor(spot / 3) % 3) - 1) * size * 0.04 - spot * size * 0.004,
    turn: 90 + ((spot % 5) - 2) * 3
  }
}
