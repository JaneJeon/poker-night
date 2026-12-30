// How wide words are, so that where they go can be worked out before anything is drawn. The widths are those of the bold Gothic A1 the
// app is set in, for letters 1 high.
const WIDTHS: Record<string, number> = {
  ' ': 0.244,
  ',': 0.37,
  '.': 0.37,
  '’': 0.36,
  '…': 0.9,
  A: 0.691,
  B: 0.696,
  C: 0.696,
  D: 0.72,
  E: 0.634,
  F: 0.593,
  G: 0.745,
  H: 0.741,
  I: 0.301,
  J: 0.539,
  K: 0.684,
  L: 0.575,
  M: 0.897,
  N: 0.746,
  O: 0.745,
  P: 0.68,
  Q: 0.745,
  R: 0.701,
  S: 0.639,
  T: 0.594,
  U: 0.736,
  V: 0.644,
  W: 0.919,
  X: 0.647,
  Y: 0.659,
  Z: 0.633,
  a: 0.575,
  b: 0.614,
  c: 0.542,
  d: 0.614,
  e: 0.587,
  f: 0.364,
  g: 0.598,
  h: 0.593,
  i: 0.281,
  j: 0.287,
  k: 0.555,
  l: 0.278,
  m: 0.871,
  n: 0.588,
  o: 0.59,
  p: 0.614,
  q: 0.613,
  r: 0.393,
  s: 0.521,
  t: 0.387,
  u: 0.586,
  v: 0.547,
  w: 0.777,
  x: 0.559,
  y: 0.547,
  z: 0.514
}
const DIGIT = 0.586
const HANGUL = 1

export function textWidth(text: string, size = 1): number {
  const letters = [...text].map(letter => {
    if (/\d/.test(letter)) return DIGIT
    // Leave room for Latin glyph rounding across browser engines.
    const width = WIDTHS[letter] ?? HANGUL
    return /[A-Za-z]/.test(letter) ? 1.06 * width : width
  })
  return size * letters.reduce((sum, width) => sum + width, 0)
}

/** As few lines as these words need, or more of them where a line would get too long. */
export function linesOf(text: string, width: number, size: number): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`
    if (lines.length && textWidth(longer, size) <= width)
      lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}
