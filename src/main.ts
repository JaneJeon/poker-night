import { client } from './client.ts'
import { ART } from './sprite.ts'

// A page to try one thing by hand. It's only there under `npm run dev`: a build leaves this line out.
if (import.meta.env.DEV && location.pathname === '/part')
  await import('../dev/part.ts')

document.body.insertAdjacentHTML('afterbegin', ART)
client()
