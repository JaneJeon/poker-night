// Takes a picture of every story once it lies still. That only happens under Vitest. What looks different from the version before is
// shown by .github/workflows/gallery.yml.
interface Story {
  id: string
  canvasElement: HTMLElement
}

export async function takePicture({ id, canvasElement }: Story) {
  if (!('__vitest_browser__' in globalThis)) return
  const { expect } = await import('vitest')
  await document.fonts.ready
  // The story itself, after the symbols that everything is drawn with.
  await expect(canvasElement.lastElementChild).toMatchScreenshot(id)
}
