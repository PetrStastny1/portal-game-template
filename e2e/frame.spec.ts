import { expect, test } from '@playwright/test'

const sizes = [
  { width: 1920, height: 1080, orientation: 'landscape' },
  { width: 1366, height: 768, orientation: 'landscape' },
  { width: 844, height: 390, orientation: 'landscape' },
  { width: 390, height: 844, orientation: 'portrait' },
]

for (const size of sizes) {
  test(`the backdrop covers ${size.width}×${size.height} and the game fills the frame`, async ({ page }) => {
    await page.setViewportSize(size)
    await page.goto('/')
    const backdrop = page.locator('.backdrop img')
    await expect(backdrop).toHaveJSProperty('complete', true)
    // The artwork matching the window's orientation is chosen, so cover crops only a little of it.
    const artwork = await backdrop.evaluate((image: HTMLImageElement) => image.naturalWidth > image.naturalHeight ? 'landscape' : 'portrait')
    expect(artwork).toBe(size.orientation)
    expect(await backdrop.evaluate((image) => getComputedStyle(image).objectFit)).toBe('cover')
    expect(await backdrop.boundingBox()).toEqual({ x: 0, y: 0, width: size.width, height: size.height })

    // A fresh profile goes straight into the game, which renders at the size of the whole window.
    const canvas = page.locator('.game-host canvas')
    await expect(canvas).toBeVisible()
    expect(await page.locator('.game-host').boundingBox()).toEqual({ x: 0, y: 0, width: size.width, height: size.height })
    await expect
      .poll(() => canvas.evaluate((element: HTMLCanvasElement) => [element.width, element.height].map((side) => side / devicePixelRatio)))
      .toEqual([size.width, size.height])
  })
}
