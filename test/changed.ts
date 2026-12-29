// Which stills does a change change, and on which device? Compares every moment before and after it (moments.mjs) and puts those that
// differ side by side for looking at.
//
//   bun test/changed.ts BEFORE AFTER OUT MOMENTS.json
//
// BEFORE and AFTER have a folder for each device: BEFORE/phone/01.png and what's in it, BEFORE/phone/01.json. Writes OUT/index.html, and
// says in $GITHUB_OUTPUT if only one device changed.
import fs from 'node:fs'
import path from 'node:path'

/** One piece of the page: how it looks, and where it is. */
export type Piece = [
  look: string,
  x: number,
  y: number,
  width: number,
  height: number
]
interface Device {
  device: string
  stills: number
  differ: string[]
}

// Letters move by up to three pixels when a font comes a moment later. The pixels themselves are never quite the same.
const isNear = (a: number, b: number) => Math.abs(a - b) <= 3

export function isSame(before: Piece[], after: Piece[]) {
  return (
    before.length === after.length &&
    before.every(([look, ...place], i) => {
      const [lookNow, ...placeNow] = after[i]
      return look === lookNow && place.every((n, j) => isNear(n, placeNow[j]))
    })
  )
}

/** The only device that changed, if there's another that didn't. */
export function alone(devices: Pick<Device, 'device' | 'differ'>[]) {
  const changed = devices.filter(({ differ }) => differ.length)
  return devices.length > 1 && changed.length === 1 ? changed[0].device : ''
}

function pieces(folder: string, still: string): Piece[] {
  const file = path.join(folder, `${still}.json`)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []
}

function compare(before: string, after: string): Device[] {
  return fs.readdirSync(after).map(device => {
    const folders = [path.join(before, device), path.join(after, device)]
    const stills = fs
      .readdirSync(folders[1])
      .filter(file => file.endsWith('.png'))
      .map(file => path.parse(file).name)
    return {
      device,
      stills: stills.length,
      differ: stills.filter(
        still => !isSame(pieces(folders[0], still), pieces(folders[1], still))
      )
    }
  })
}

function sideBySide(
  devices: Device[],
  folders: Record<string, string>,
  out: string,
  names: string[]
) {
  const picture = (device: string, still: string, when: string) => {
    const name = `${device}-${still}-${when}.png`
    fs.copyFileSync(
      path.join(folders[when], device, `${still}.png`),
      path.join(out, name)
    )
    return `<img loading="lazy" src="${name}">`
  }
  const pair = (device: string, still: string) =>
    `<h2>${names[Number(still) - 1]}</h2><div>${Object.keys(folders)
      .map(when => picture(device, still, when))
      .join('')}</div>`
  const style =
    'body { font: 16px sans-serif; margin: 24px } div { display: flex; gap: 12px } img { max-width: 48%; border: 1px solid #999 }'
  const sections = devices.map(
    ({ device, differ }) =>
      `<h1>${device}</h1>${differ.map(still => pair(device, still)).join('')}`
  )
  fs.writeFileSync(
    path.join(out, 'index.html'),
    `<!doctype html><meta charset="utf-8"><style>${style}</style>${sections.join('')}`
  )
}

if (import.meta.main) {
  const [before, after, out, moments] = process.argv.slice(2)
  const devices = compare(before, after)
  const names = JSON.parse(fs.readFileSync(moments, 'utf8')).map(
    ({ name }: { name: string }) => name
  )
  fs.mkdirSync(out, { recursive: true })
  sideBySide(devices, { before, after }, out, names)

  const summary = devices
    .map(
      ({ device, stills, differ }) =>
        `${device}: ${differ.length} of ${stills} stills changed`
    )
    .join('\n\n')
  console.log(summary)
  const { GITHUB_STEP_SUMMARY, GITHUB_OUTPUT } = process.env
  if (GITHUB_STEP_SUMMARY)
    fs.appendFileSync(GITHUB_STEP_SUMMARY, `${summary}\n`)
  if (GITHUB_OUTPUT)
    fs.appendFileSync(GITHUB_OUTPUT, `alone=${alone(devices)}\n`)
}
