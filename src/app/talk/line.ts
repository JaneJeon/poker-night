// The line to a room on the server. It comes back by itself, however often it breaks, and says so only when that takes long.

import { NO_SUCH_ROOM } from '../../protocol.ts'

/** Lines break all the time and are back at once: a phone changes masts, the server is replaced. That's nobody's business unless it lasts. */
const PATIENCE = 2000
const GREET_EVERY = 4000

interface HearsOnTheLine {
  /** Something came. `isBack` when it's the first thing after the line was gone. */
  heard: (message: unknown, isBack: boolean) => void
  /** Whether the line has been gone for longer than anybody would overlook. */
  lost: (is: boolean) => void
  /** The server knows nothing at this address. */
  nowhere: () => void
}

export interface Line {
  /** Whether it went out. What can't is gone. */
  send: (message: object) => boolean
  /** Asks for a sign of life. A phone can come back to a line that looks open and isn't. */
  check: (within: number) => void
  /** Hangs up for good, after a last word if there is one. The promise is kept when the server has heard it or won't any more. */
  close: (last?: object) => Promise<void>
}

export function openLine(address: string, hears: HearsOnTheLine): Line {
  let socket: WebSocket | null = null
  let isOpen = false
  let isClosed = false
  let tries = 0
  let goneSince: number | null = null
  let silence: { timer: Timer; by: number } | null = null
  let again: Timer
  let patience: Timer

  function connect() {
    if (isClosed || (socket && socket.readyState < WebSocket.CLOSING)) return
    clearTimeout(again)
    const mine = new WebSocket(address)
    socket = mine
    setTimeout(() => {
      if (mine.readyState === WebSocket.CONNECTING) mine.close()
    }, 8000)
    mine.onmessage = (e: MessageEvent<string>) => {
      if (mine !== socket || isClosed) return
      stopWaiting()
      const message = JSON.parse(e.data) as { hi?: number }
      if (message.hi) return
      const isBack = !isOpen
      isOpen = true
      tries = 0
      goneSince = null
      clearTimeout(patience)
      hears.lost(false)
      hears.heard(message, isBack)
    }
    mine.onclose = e => {
      if (mine !== socket || isClosed) return
      stopWaiting()
      if (e.code === NO_SUCH_ROOM) {
        end()
        return hears.nowhere()
      }
      cut()
      again = setTimeout(connect, untilNextTry())
    }
  }
  /** A new server may come up between two tries, so for as long as nobody has noticed it tries often. */
  function untilNextTry() {
    if (!tries) {
      tries = 1
      return Math.random() * 120
    }
    if (goneSince !== null && performance.now() - goneSince < PATIENCE)
      return 250
    return Math.min(5000, 150 * 2 ** ++tries)
  }
  function cut() {
    isOpen = false
    if (goneSince !== null) return
    goneSince = performance.now()
    patience = setTimeout(() => hears.lost(true), PATIENCE)
  }

  function send(message: object) {
    if (socket?.readyState !== WebSocket.OPEN) return false
    socket.send(JSON.stringify(message))
    return true
  }
  function stopWaiting() {
    clearTimeout(silence?.timer)
    silence = null
  }
  function check(within: number) {
    if (!send({ t: 'hi' })) return
    const by = performance.now() + within
    if (silence && silence.by <= by) return
    stopWaiting()
    const asked = socket!
    const timer = setTimeout(() => {
      silence = null
      if (asked !== socket) return
      socket = null
      asked.close()
      cut()
      connect()
    }, within)
    silence = { timer, by }
  }

  const greeting = setInterval(() => check(3000), GREET_EVERY)
  const onOffline = () => check(1200)
  // Phones drop the line in the background, so it's looked at the moment somebody comes back.
  function onLook() {
    if (document.hidden) return
    tries = 0
    connect()
    check(2500)
  }
  addEventListener('online', connect)
  addEventListener('pageshow', connect)
  addEventListener('offline', onOffline)
  document.addEventListener('visibilitychange', onLook)
  function end() {
    isClosed = true
    clearInterval(greeting)
    clearTimeout(again)
    clearTimeout(patience)
    stopWaiting()
    removeEventListener('online', connect)
    removeEventListener('pageshow', connect)
    removeEventListener('offline', onOffline)
    document.removeEventListener('visibilitychange', onLook)
  }

  // What can't be heard within this time is found out without it.
  const LAST_WORD = 1000
  function close(last?: object) {
    end()
    const mine = socket
    if (mine?.readyState !== WebSocket.OPEN) {
      mine?.close()
      return Promise.resolve()
    }
    return new Promise<void>(done => {
      mine.onclose = () => done()
      setTimeout(done, LAST_WORD)
      if (last) send(last)
      mine.close()
    })
  }

  goneSince = performance.now()
  patience = setTimeout(() => hears.lost(true), PATIENCE)
  connect()
  return { send, check, close }
}
type Timer = ReturnType<typeof setTimeout> | undefined
