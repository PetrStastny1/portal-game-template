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
  const canvas = page.locator('.game-host canvas')
  await expect(canvas).toBeVisible()
  const centerColor = () =>
    canvas.evaluate((element: HTMLCanvasElement) => {
      const pixel = element.getContext('2d')!.getImageData(element.width / 2, element.height / 2, 1, 1).data
      return Array.from(pixel.slice(0, 3))
    })

  await expect.poll(() => page.evaluate(() => window.__gameTestControl !== undefined)).toBe(true)
  await expect(page.evaluate(() => window.__gameTestControl!.openLevel(2))).rejects.toThrow('outside')
  await page.evaluate(() => window.__gameTestControl!.openLevel(1))
  expect(await centerColor()).toEqual([0x1d, 0x1d, 0x1f])
  await page.evaluate(() => window.__gameTestControl!.playSolution())
  expect(await centerColor()).toEqual([0x34, 0xc7, 0x59])
})
