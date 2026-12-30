import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './app/base.css'
import { Symbols } from './app/draw/Symbols.tsx'
import { RoomScreen } from './app/room/RoomScreen.tsx'
import { TitleScreen } from './app/room/TitleScreen.tsx'
import { visit } from './app/room/visit.ts'
import { rememberTheWayHere } from './app/room/ways-back.ts'

const [, place, key] = location.pathname.split('/')
const root = createRoot(document.getElementById('app')!)
if (import.meta.env.DEV && place === 'part') {
  await import('../dev/part.ts')
  rememberTheWayHere()
  root.render([
    createElement(Symbols, { key: 'symbols' }),
    createElement(RoomScreen, { key: 'room', visit: visit('part') })
  ])
} else if (place === 't') {
  rememberTheWayHere()
  root.render([
    createElement(Symbols, { key: 'symbols' }),
    createElement(RoomScreen, { key: 'room', visit: visit(key) })
  ])
} else {
  root.render([
    createElement(Symbols, { key: 'symbols' }),
    createElement(TitleScreen, { key: 'title' })
  ])
}
