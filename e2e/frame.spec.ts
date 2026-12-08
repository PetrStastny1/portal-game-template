// The frame around any game: the backdrop covers the window and the game host fills it, and the game hears its size
// and pixel ratio through `resize`. The game is the contract-only test game (e2e/support/shell.ts).

import type { Page } from '@playwright/test'
import { expect, openShell, test, testGameCalls } from './support/shell.ts'

test.use({ locale: 'en-US' })

const sizes = [
  { width: 1920, height: 1080, orientation: 'landscape' },
  { width: 1366, height: 768, orientation: 'landscape' },
  { width: 844, height: 390, orientation: 'landscape' },
  { width: 390, height: 844, orientation: 'portrait' },
]

const lastResize = async (page: Page) => (await testGameCalls(page)).findLast((call) => call.startsWith('resize'))

for (const pixelRatio of [1, 2]) {
  test.describe(`at pixel ratio ${pixelRatio}`, () => {
    test.use({ deviceScaleFactor: pixelRatio })

    for (const size of sizes) {
      test(`the backdrop covers ${size.width}×${size.height} and the game fills the frame`, async ({ page }) => {
        await page.setViewportSize(size)
        await openShell(page, { testGame: true })
        const backdrop = page.locator('.backdrop img')
        await expect(backdrop).toHaveJSProperty('complete', true)
        // The artwork matching the window's orientation is chosen, so cover crops only a little of it.
        const artwork = await backdrop.evaluate((image: HTMLImageElement) => image.naturalWidth > image.naturalHeight ? 'landscape' : 'portrait')
        expect(artwork).toBe(size.orientation)
        expect(await backdrop.evaluate((image) => getComputedStyle(image).objectFit)).toBe('cover')
        expect(await backdrop.boundingBox()).toEqual({ x: 0, y: 0, width: size.width, height: size.height })

        // A fresh profile goes straight into the game, whose host covers the whole window.
        await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
        expect(await page.locator('.game-host').boundingBox()).toEqual({ x: 0, y: 0, width: size.width, height: size.height })
        await expect.poll(() => lastResize(page)).toBe(`resize ${size.width}x${size.height}@${pixelRatio}`)
      })
    }

    test('the game hears a new size when the window changes', async ({ page }) => {
      await page.setViewportSize({ width: 1366, height: 768 })
      await openShell(page, { testGame: true })
      await expect.poll(() => lastResize(page)).toBe(`resize 1366x768@${pixelRatio}`)
      await page.setViewportSize({ width: 390, height: 844 })
      await expect.poll(() => lastResize(page)).toBe(`resize 390x844@${pixelRatio}`)
    })
  })
}

test('the game hears a new pixel ratio when the window moves to another screen', async ({ page }) => {
  // Browsers under test cannot move a page to another screen, so the test changes the ratio the page reads and sends
  // the change of the resolution query the shell watches.
  await page.addInitScript(() => {
    const queries: MediaQueryList[] = []
    const match = window.matchMedia.bind(window)
    window.matchMedia = (query) => {
      const list = match(query)
      if (query.includes('resolution')) queries.push(list)
      return list
    }
    let ratio = 1
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => ratio })
    ;(window as unknown as { moveToScreen(next: number): void }).moveToScreen = (next) => {
      ratio = next
      const watched = queries.at(-1)!
      watched.dispatchEvent(new Event('change'))
    }
  })
  await page.setViewportSize({ width: 1366, height: 768 })
  await openShell(page, { testGame: true })
  await expect.poll(() => lastResize(page)).toBe('resize 1366x768@1')
  const moveToScreen = (ratio: number) => page.evaluate((next) => (window as unknown as { moveToScreen(next: number): void }).moveToScreen(next), ratio)
  await moveToScreen(2)
  await expect.poll(() => lastResize(page)).toBe('resize 1366x768@2')
  await moveToScreen(1.5)
  await expect.poll(() => lastResize(page)).toBe('resize 1366x768@1.5')
})
