// What this browser remembers for every page of the app, and the ways between those pages.
import type { Language } from '../words/words.ts'
import { afterCorner } from './back.ts'

const query = () => new URLSearchParams(location.search)
/** ?as=2 lets two people share one browser, each in their own tab. */
const languageKey = () => `langme${query().get('as') ?? ''}`

export function currentLanguage(): Language {
  let kept: string | null = null
  try {
    kept = localStorage.getItem(languageKey())
  } catch {
    // It isn't there to read.
  }
  const language =
    query().get('lang') ??
    kept ??
    navigator.languages.find(l => /^(ko|en)/.test(l)) ??
    'en'
  return language.startsWith('ko') ? 'ko' : 'en'
}
export function rememberLanguage(language: Language) {
  try {
    localStorage.setItem(languageKey(), language)
  } catch {
    // It lasts as long as the page.
  }
}

/** The title leaves a word when it leads somewhere. The page that opens next keeps it for as long as you're there. */
export function rememberTheWayHere() {
  try {
    if (!sessionStorage.getItem('via')) return
    sessionStorage.removeItem('via')
    if (!history.state) history.replaceState({ via: 1 }, '')
  } catch {
    // Then the title opens anew.
  }
}
let leaving = false

/** Whoever came from the title returns there. A direct visit opens the title as a new page. */
export function goToTitle() {
  if (leaving) return
  leaving = true
  addEventListener(
    'pageshow',
    () => {
      leaving = false
    },
    { once: true }
  )
  afterCorner(() => {
    const { via } = (history.state ?? {}) as { via?: number }
    if (via) history.back()
    // A new navigation discards the corner from Forward history of a direct visit.
    else location.assign(`/${location.search}`)
  })
}
