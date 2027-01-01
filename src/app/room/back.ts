import { useEffect, useEffectEvent, useRef, useState } from 'react'

/** What history says while something lies over the page. */
type Sheet = 'menu' | 'past' | 'others'
interface Covered {
  sheet?: Sheet
  covered?: boolean
  corner?: string
  via?: unknown
}
const entryState = () => (history.state ?? {}) as Covered
const isCovered = () => !!entryState().covered

interface TitleVisit {
  key: string
  id: string
  to: string
}
const previousEntry = () => {
  const navigation = window.navigation
  const here = navigation?.currentEntry
  return here && navigation.entries()[here.index - 1]
}
const sameEntry = (
  visit: unknown,
  entry?: NavigationHistoryEntry | null
): visit is TitleVisit => {
  if (!entry || !visit || typeof visit !== 'object') return false
  const { key, id, to } = visit as Partial<TitleVisit>
  return typeof to === 'string' && key === entry.key && id === entry.id
}

/** The title identifies its actual history entry for the navigation it is about to make. */
export function rememberTitleDeparture(to: string) {
  try {
    const here = window.navigation?.currentEntry
    if (here && here.key && here.id)
      sessionStorage.setItem(
        'via',
        JSON.stringify({ key: here.key, id: here.id, to })
      )
    else sessionStorage.removeItem('via')
  } catch {
    // Back cannot be verified here. Leave opens the title anew.
  }
}

/** Accept only the specific departure that actually put this page after the title. */
export function rememberTitleEntry() {
  try {
    const saved = sessionStorage.getItem('via')
    sessionStorage.removeItem('via')
    const visit: unknown = JSON.parse(saved ?? 'null')
    if (
      !history.state &&
      sameEntry(visit, previousEntry()) &&
      visit.to === location.pathname + location.search
    )
      history.replaceState({ via: visit }, '')
  } catch {
    // A browser that keeps nothing can still open the title anew.
  }
}

export function titleBehind() {
  const previous = previousEntry()
  const via = entryState().via
  if (sameEntry(via, previous)) return true
  // Old history flags are only trustworthy when the previous URL proves it was the title.
  if (via === 1 && previous?.url) {
    const url = new URL(previous.url)
    return url.origin === location.origin && url.pathname === '/'
  }
  return false
}

/** Only traverse entries of this document. A restored corner may have no such entry behind it. */
export function canBackWithinDocument(steps = 1) {
  const navigation = window.navigation
  const here = navigation?.currentEntry
  if (!here) return false
  const entries = navigation.entries()
  return Array.from(
    { length: steps },
    (_, i) => entries[here.index - i - 1]?.sameDocument
  ).every(Boolean)
}

// Without history-entry inspection, only a corner opened by this active
// document can be closed by traversal. A restored document loses that proof.
let cornerHere = Math.random().toString(36)
if (typeof window !== 'undefined')
  window.addEventListener('pageshow', e => {
    if (e.persisted) cornerHere = Math.random().toString(36)
  })

function canCloseCorner(requireProof = false) {
  return window.navigation?.currentEntry
    ? canBackWithinDocument()
    : !requireProof && entryState().corner === cornerHere
}

/** An unproven corner cannot lead back farther. Clear it in place, including an unproven title flag. */
export function discardCorner() {
  const rest: Record<string, unknown> = { ...(history.state as object) }
  delete rest.sheet
  delete rest.covered
  delete rest.corner
  delete rest.via
  history.replaceState(Object.keys(rest).length ? rest : null, '')
}

/** While something lies over the page, the browser's way back puts that away and goes nowhere. */
export function useBackCloses(isOpen: boolean, close: () => void) {
  const onBack = useEffectEvent(() => {
    if (!isCovered()) close()
  })
  useEffect(() => {
    if (!isOpen) return
    history.pushState(
      { ...(history.state as object), covered: true, corner: cornerHere },
      ''
    )
    addEventListener('popstate', onBack)
    return () => {
      removeEventListener('popstate', onBack)
      if (isCovered()) {
        if (canCloseCorner()) history.back()
        else discardCorner()
      }
    }
  }, [isOpen])
}

/** Run an act once every open corner entry has been passed. Older builds could add several. */
export function afterCorner(closed: () => void, requireProof = false) {
  if (!isCovered()) return closed()
  if (!canCloseCorner(requireProof)) {
    discardCorner()
    return closed()
  }
  addEventListener(
    'popstate',
    () => setTimeout(() => afterCorner(closed, requireProof)),
    {
      once: true
    }
  )
  history.back()
}

/** Older practice entries have a cover but no name for the sheet. */
const currentSheet = () => (isCovered() ? (entryState().sheet ?? 'menu') : null)

/** The sheet follows its browser entry, including Forward and reload. */
export function useSheetHistory() {
  const [sheet, setSheet] = useState(currentSheet)
  const closing = useRef(false)

  useEffect(() => {
    const sync = () => setSheet(currentSheet())
    addEventListener('popstate', sync)
    addEventListener('pageshow', sync)
    return () => {
      removeEventListener('popstate', sync)
      removeEventListener('pageshow', sync)
    }
  }, [])

  function show(next: Sheet | null) {
    if (next === currentSheet() || closing.current) return
    if (next) {
      history.pushState(
        {
          ...(history.state as object),
          covered: true,
          corner: cornerHere,
          sheet: next
        },
        ''
      )
      setSheet(next)
    } else {
      // The popover may hear the same outside press twice. Traverse only once.
      closing.current = true
      afterCorner(() => {
        closing.current = false
        setSheet(currentSheet())
      })
    }
  }
  return [sheet, show] as const
}

export function useSoloCornerHistory() {
  const [sheet, show] = useSheetHistory()
  return [
    sheet === 'menu',
    (open: boolean) => show(open ? 'menu' : null)
  ] as const
}
