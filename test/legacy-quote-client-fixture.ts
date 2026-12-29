import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import type { Room } from '../src/room.ts'

const drag = vi.hoisted(() => ({
  down: (_event: PointerEvent) => {},
  move: (_event: PointerEvent) => {},
  end: (_event: PointerEvent) => {}
}))
vi.mock('interactjs', () => {
  const interact = (selector: string) => {
    const chips = selector.startsWith('.slot')
    const chain = {
      draggable({
        listeners
      }: {
        listeners: { move: typeof drag.move; end: typeof drag.end }
      }) {
        if (chips) Object.assign(drag, listeners)
        return chain
      },
      styleCursor() {
        return chain
      },
      preventDefault() {
        return chain
      },
      on(_type: string, callback: typeof drag.down) {
        if (chips) drag.down = callback
        return chain
      }
    }
    return chain
  }
  return { default: Object.assign(interact, { maxInteractions() {} }) }
})

const listeners: [
  EventTarget,
  string,
  EventListenerOrEventListenerObject | null,
  AddEventListenerOptions | boolean | undefined
][] = []

const shell = readFileSync('index.html', 'utf8').match(
  /<body>(.*)<\/body>/s
)![1]
const sockets: Wire[] = []
class Wire {
  readyState = 1
  messages: ({ t: string } & Record<string, unknown>)[] = []
  onmessage?: (e: { data: string }) => void
  onclose?: (e: { code: number }) => void
  constructor() {
    sockets.push(this)
  }
  send(raw: string) {
    const message = JSON.parse(raw) as { t: string } & Record<string, unknown>
    if (message.t === 'hi') setTimeout(() => this.receive({ hi: 1 }))
    else this.messages.push(message)
  }
  close() {
    this.readyState = 3
    this.onclose?.({ code: 1012 })
  }
  receive(view: unknown) {
    this.onmessage?.({ data: JSON.stringify(view) })
  }
  view(room: Room, got?: unknown, current = true) {
    this.receive({
      ...room.view('2'),
      ...(!current ? { exchangeSeq: undefined } : {}),
      ...(got ? { got } : {})
    })
  }
  quotes() {
    return this.messages.filter(m => m.t === 'exchange')
  }
}

beforeEach(() => {
  const add = Object.getOwnPropertyDescriptor(
    EventTarget.prototype,
    'addEventListener'
  )!.value as EventTarget['addEventListener']
  vi.spyOn(EventTarget.prototype, 'addEventListener').mockImplementation(
    function (this: EventTarget, type, listener, options) {
      listeners.push([this, type, listener, options])
      add.call(this, type, listener, options)
    }
  )
  vi.useFakeTimers()
  vi.resetModules()
  sockets.length = 0
  document.body.innerHTML = shell
  history.replaceState(null, '', '/t/dev?lang=en')
  localStorage.clear()
  vi.stubGlobal('WebSocket', Wire)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const rival = this.closest('.rival')?.getAttribute('data-id')
      if (rival === '1') return new DOMRect(350, 100, 100, 100)
      if (rival === '0') return new DOMRect(100, 100, 100, 100)
      if (rival === '3') return new DOMRect(600, 100, 100, 100)
      if (this.closest('.pot')) return new DOMRect(350, 300, 100, 100)
      if (this.closest('.purse')) return new DOMRect(100, 600, 40, 40)
      return new DOMRect(100, 450, 40, 40)
    }
  )
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      resume() {
        return Promise.resolve()
      }
    }
  )
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'),
    addEventListener() {}
  }))
  Element.prototype.animate = function () {
    return {
      finished: Promise.resolve(),
      cancel() {},
      effect: { target: this }
    } as unknown as Animation
  }
  Element.prototype.getAnimations = () => []
  HTMLDialogElement.prototype.close = () => {}
})
afterEach(() => {
  for (const [target, type, listener, options] of listeners.splice(0))
    target.removeEventListener(type, listener, options)
  vi.restoreAllMocks()
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const button = () =>
  document.querySelector<HTMLButtonElement>('[data-do="swap"]')
const wait = () => vi.advanceTimersByTimeAsync(1500)
const currentWire = () => sockets.at(-1)!
async function open(room: Room, lang = 'en') {
  history.replaceState(null, '', `/t/dev?lang=${lang}`)
  await import('../src/main.ts')
  const wire = currentWire()
  wire.view(room)
  await wait()
  return wire
}
const click = () => button()!.click()
const press = () =>
  button()!.dispatchEvent(
    new MouseEvent('pointerdown', { bubbles: true, button: 0 })
  )
const release = () =>
  button()!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))

const held = () => document.querySelector('#air .hold .tag')
const pointer = (x: number, y: number, target?: Element) =>
  ({
    clientX: x,
    clientY: y,
    pointerType: 'mouse',
    pointerId: 1,
    button: 0,
    target
  }) as unknown as PointerEvent
function liftBlack() {
  const source = document.querySelector('.me .slot[data-col="k0"]')!
  drag.down(pointer(120, 600, source))
}
function hoverExchange() {
  drag.move(pointer(390, 140))
}
function dropExchange() {
  drag.end(pointer(390, 140))
}
async function offerBlack() {
  liftBlack()
  hoverExchange()
  await wait()
  expect(held()?.textContent).toContain('Exchange')
}

// The current core can offer a direct call after the first quoted exchange.
// A fresh receipt is still available by deliberately exchanging ten whites with the real red holder.
async function offerWhites() {
  const source = document.querySelector('.me .slot[data-col="w0"]')!
  drag.down(pointer(120, 625, source))
  hoverExchange()
  await wait()
  expect(held()?.textContent).toContain('Exchange')
}

const status = () =>
  document.querySelector('.purse .exchange-confirmation')?.textContent

export {
  drag,
  button,
  wait,
  currentWire,
  open,
  click,
  press,
  release,
  held,
  pointer,
  liftBlack,
  hoverExchange,
  dropExchange,
  offerBlack,
  offerWhites,
  status
}
