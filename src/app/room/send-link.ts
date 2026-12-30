/** The link is the room. A phone asks whom to send it to. Elsewhere it's copied, and the answer says whether it was. */
export async function sendLink(key: string, title: string): Promise<boolean> {
  const url = `${location.origin}/t/${key}`
  if ('share' in navigator && matchMedia('(pointer:coarse)').matches)
    try {
      await navigator.share({ title, url })
      return false
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
    }
  const isCopied = await copy(url)
  if (!isCopied) prompt(title, url)
  return isCopied
}

/** Browsers inside chat apps often refuse the new way of copying and still know the old one. */
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return copyByHand(text)
  }
}
function copyByHand(text: string) {
  const field = document.createElement('textarea')
  const before = document.activeElement
  field.value = text
  field.readOnly = true
  field.style.cssText = 'position:fixed;top:0;opacity:0;user-select:text'
  // The menu closes when the focus leaves it.
  const menu = document.querySelector('[role=dialog]')
  ;(menu ?? document.body).append(field)
  field.select()
  field.setSelectionRange(0, text.length)
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    if (before instanceof HTMLElement) before.focus()
  }
}
