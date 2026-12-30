import chip from '../../../art/tab.svg'
import markedChip from '../../../art/tab-awaited.svg'

/** The game stays recognisable in the browser tab, even while it waits for you. */
export function nameTab(title: string, awaited: string | null = null) {
  document.title = awaited ? `${title} (${awaited})` : title
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  const href = awaited ? markedChip : chip
  if (icon && icon.getAttribute('href') !== href) icon.href = href
}
