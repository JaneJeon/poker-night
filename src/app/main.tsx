// The page of the app: the title at `/`, single player at `/solo`, and a room at `/t/<its key>`.
import { createRoot } from 'react-dom/client'
import '../fonts.css'
import './base.css'
import { Symbols } from './draw/Symbols.tsx'
import { RoomScreen } from './room/RoomScreen.tsx'
import { SoloScreen } from './room/SoloScreen.tsx'
import { TitleScreen } from './room/TitleScreen.tsx'
import { visit } from './room/visit.ts'
import { rememberTheWayHere } from './room/ways-back.ts'

function screen() {
  const [, place, key] = location.pathname.split('/')
  if (!place) return <TitleScreen />
  rememberTheWayHere()
  return place === 't' ? <RoomScreen visit={visit(key)} /> : <SoloScreen />
}

createRoot(document.getElementById('app')!).render(
  <>
    <Symbols />
    {screen()}
  </>
)
