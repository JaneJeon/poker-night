// A room opened from an invitation has no title page behind its door yet.

/** Back and Forward can cross pages that share a document's history. Open the page at the new address. */
export function reloadWhenPageChanges() {
  const path = location.pathname
  addEventListener('popstate', () => {
    if (location.pathname !== path) location.reload()
  })
}

/** Keep the invitation itself as the current address, with the title just before it. */
export function rememberDoorHistory() {
  // On a reloaded or revisited door the step is already there.
  if (history.state || location.protocol === 'file:') return
  const room = location.href
  history.replaceState({ doorTitle: true }, '', `/${location.search}`)
  history.pushState({ via: 1 }, '', room)
}
