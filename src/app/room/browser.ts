// What this browser remembers for every page of the app, and the ways between those pages.
import type { Language } from '../words/words.ts'
import { isCovered } from './back.ts'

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
  // Reload and Forward can restore the menu's history step without opening it.
  const skipClosedMenu = () => {
    if (isCovered()) history.back()
  }
  skipClosedMenu()
  addEventListener('popstate', skipClosedMenu)

  try {
    if (!sessionStorage.getItem('via')) return
    sessionStorage.removeItem('via')
    if (!history.state) history.replaceState({ via: 1 }, '')
  } catch {
    // Then the title opens anew.
  }
}
/** Whoever came from the title goes back there, so that the browser's own way back doesn't lead here again. */
export function goToTitle() {
  const { via } = (history.state ?? {}) as { via?: number }
  // The open menu is a history step of its own, so Back can close it.
  if (via) return history.go(isCovered() ? -2 : -1)
  const home = () => location.replace(`/${location.search}`)
  if (!isCovered()) return home()
  addEventListener('popstate', () => setTimeout(home), { once: true })
  history.back()
}
