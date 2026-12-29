import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../fonts.css'
import { App } from './App.tsx'
import './base.css'
import { Gallery } from './gallery/Gallery.tsx'

const gallery = new URLSearchParams(location.search).get('gallery')
createRoot(document.getElementById('app')!).render(
  <StrictMode>
    {gallery ? (
      <Gallery screen={gallery === 'laptop' ? 'laptop' : 'phone'} />
    ) : (
      <App />
    )}
  </StrictMode>
)
