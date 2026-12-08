import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

// 120 levels, the first 46 won, level 47 is next: the select opens on world 3 of 6.
async function openWithProgress(page: Page) {
  const results: Record<number, { stars: number; best: number }> = {}
  for (let level = 1; level <= 46; level++) results[level] = { stars: level === 41 ? 2 : 3, best: 10 }
  const profile = { version: 1, settings: { music: true, effects: true, vibration: true }, results, unlockedLevel: 47, coins: 0, firstVisit: '2026-01-01', game: null }
  await page.addInitScript((stored) => {
    window.__gameTestLevelCount = 120
    localStorage.setItem('portal-game-template.profile', stored)
  }, JSON.stringify(profile))
  await page.goto('/')
  return page.getByRole('region', { name: 'Select a level' })
}

test.use({ locale: 'en-US' })

test('the level select opens on the world of the next level with won, next and locked levels', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const screen = await openWithProgress(page)
  await expect(screen.getByRole('heading', { name: 'World 3' })).toBeVisible()
  await expect(screen.getByRole('listitem')).toHaveCount(20)
  await expect(screen.getByRole('button', { name: 'Level 41, stars: 2' })).toBeVisible()
  await expect(screen.getByRole('button', { name: 'Level 47', exact: true })).toHaveAttribute('data-state', 'next')
  await expect(screen.getByRole('button', { name: 'Level 48, locked' })).toHaveAttribute('aria-disabled', 'true')
  await expect(screen.getByLabel('Stars: 137')).toBeVisible()
  await expect(screen.getByRole('img', { name: 'Page: 3 / 6' })).toBeAttached()
  await expect(page.locator('.game-host')).toBeHidden()
  expect(errors).toEqual([])
})

test('the pager moves between the six worlds and stops at both ends', async ({ page }) => {
  const screen = await openWithProgress(page)
  const previous = screen.getByRole('button', { name: 'Previous page' })
  const next = screen.getByRole('button', { name: 'Next page' })
  await previous.click()
  await previous.click()
  await expect(screen.getByRole('heading', { name: 'World 1' })).toBeVisible()
  await expect(previous).toBeDisabled()
  for (let world = 2; world <= 5; world++) await next.click()
  await next.press('Enter')
  await expect(screen.getByRole('heading', { name: 'World 6' })).toBeVisible()
  await expect(previous).toBeFocused()
  await expect(screen.getByRole('button', { name: 'Level 120, locked' })).toBeVisible()
  await expect(next).toBeDisabled()
})

test('a locked level does nothing and an open one starts the game', async ({ page }) => {
  const screen = await openWithProgress(page)
  // Forced: Playwright waits for aria-disabled controls to enable, the player can still tap them.
  await screen.getByRole('button', { name: 'Level 48, locked' }).click({ force: true })
  await expect(screen).toBeVisible()
  await screen.getByRole('button', { name: 'Level 45, stars: 3' }).click()
  await expect(screen).toBeHidden()
  await expect(page.locator('.game-host canvas')).toBeVisible()
})

test('the keyboard moves through the tiles and the worlds', async ({ page }) => {
  const screen = await openWithProgress(page)
  const level = (name: string) => screen.getByRole('button', { name, exact: true })
  await level('Level 46, stars: 3').focus()
  await page.keyboard.press('ArrowRight')
  await expect(level('Level 47')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(level('Level 42, stars: 3')).toBeFocused()
  await page.keyboard.press('PageDown')
  await expect(screen.getByRole('heading', { name: 'World 4' })).toBeVisible()
  await expect(level('Level 62, locked')).toBeFocused()
  await page.keyboard.press('PageUp')
  await expect(screen.getByRole('heading', { name: 'World 3' })).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await expect(level('Level 48, locked')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(level('Level 47')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(screen).toBeHidden()
})
