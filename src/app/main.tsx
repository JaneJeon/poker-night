import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../fonts.css'
import { App } from './App.tsx'
import './base.css'

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
