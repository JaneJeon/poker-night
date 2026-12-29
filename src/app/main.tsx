import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../fonts.css'
import './base.css'
import { Gallery } from './gallery/Gallery.tsx'

const screen =
  new URLSearchParams(location.search).get('screen') === 'laptop'
    ? 'laptop'
    : 'phone'
createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <Gallery screen={screen} />
  </StrictMode>
)
