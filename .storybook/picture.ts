// Every story is compared with its picture. That only happens under Vitest: in Storybook itself there's nothing to compare with.
interface Story {
  id: string
  canvasElement: HTMLElement
}

export async function comparePicture({ id, canvasElement }: Story) {
  if (!('__vitest_browser__' in globalThis)) return
  const { expect } = await import('vitest')
  await document.fonts.ready
  // The story itself, after the symbols that everything is drawn with.
  await expect(canvasElement.lastElementChild).toMatchScreenshot(id)
}
