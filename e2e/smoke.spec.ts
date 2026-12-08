import { expect, test } from '@playwright/test'
import { gameConfig } from '../src/config.ts'

test('the page loads without console errors and runs the game inside the frame', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')

  const frame = page.getByRole('region', { name: 'Game' })
  const canvas = frame.locator('.game-host canvas')
  await expect(canvas).toBeVisible()
  await expect(page).toHaveTitle(gameConfig.name)

  // The game renders at the size of its host and the device pixel ratio, which proves resize reached it.
  const host = await frame.locator('.game-host').boundingBox()
  const canvasSize = await canvas.evaluate((element: HTMLCanvasElement) => ({
    backing: [element.width, element.height],
    pixelRatio: devicePixelRatio,
  }))
  expect(host).not.toBeNull()
  expect(canvasSize.backing).toEqual([host!.width, host!.height].map((side) => Math.round(side * canvasSize.pixelRatio)))
  expect(canvasSize.backing[0]).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('the frame follows the window size', async ({ page }) => {
  await page.goto('/')
  const host = page.locator('.game-host')
  await expect(host.locator('canvas')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => host.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.width / devicePixelRatio))
    .toBe(390)
})

test('the development server serves the sound board', async ({ page }) => {
  await page.goto('/sounds.html')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${gameConfig.name} – sound board`)
})

test('the development control opens a level and plays its solution to the end', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.game-host canvas')).toBeVisible()

  // That the playback really wins the level is checked against the game's own board in e2e/demo.spec.ts.
  await expect.poll(() => page.evaluate(() => window.__gameTestControl !== undefined)).toBe(true)
  await expect(page.evaluate(() => window.__gameTestControl!.openLevel(2))).rejects.toThrow('outside')
  await page.evaluate(() => window.__gameTestControl!.openLevel(1))
  await page.evaluate(() => window.__gameTestControl!.playSolution())
})
