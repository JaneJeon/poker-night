import { createElement } from 'react'
import { island } from './app/island.tsx'
import { reloadWhenPageChanges } from './app/room/door-history.ts'
import { TitleScreen } from './app/room/TitleScreen.tsx'
import { client } from './client.ts'
import { ART } from './sprite.ts'

// A page to try one thing by hand. It's only there under `npm run dev`: a build leaves this line out.
if (import.meta.env.DEV && location.pathname === '/part')
  await import('../dev/part.ts')

reloadWhenPageChanges()
document.body.insertAdjacentHTML('afterbegin', ART)
if (location.pathname === '/')
  island(document.getElementById('app')!, createElement(TitleScreen))
else client()
