import type { Page } from '@playwright/test'
import { gameConfig } from '../src/config.ts'
import { expect, openShell, profile, test, testGameCalls } from './support/shell.ts'

// 120 levels, the first 46 won, level 47 is next: the select opens on world 3 of 6. Today is the first visit, so no
// daily reward window covers the title screen. The contract-only test game takes any level number.
async function openWithProgress(page: Page) {
  const results: Record<number, { stars: 1 | 2 | 3; best: number }> = {}
  for (let level = 1; level <= 46; level++) results[level] = { stars: level === 41 ? 2 : 3, best: 10 }
  await page.addInitScript(() => (window.__gameTestLevelCount = 120))
  await openShell(page, { testGame: true, today: '2026-01-01', stored: profile({ results, unlockedLevel: 47, firstVisit: '2026-01-01' }) })
  await page.getByRole('button', { name: 'Levels' }).click()
  return page.getByRole('region', { name: 'Select a level' })
}

test.use({ locale: 'en-US' })

test('the level select opens on the world of the next level with won, next and locked levels', async ({ page }) => {
  const screen = await openWithProgress(page)
  await expect(screen.getByRole('heading', { name: 'World 3' })).toBeVisible()
  await expect(screen.getByRole('listitem')).toHaveCount(20)
  await expect(screen.getByRole('button', { name: 'Level 41, stars: 2' })).toBeVisible()
  await expect(screen.getByRole('button', { name: 'Level 47', exact: true })).toHaveAttribute('data-state', 'next')
  await expect(screen.getByRole('button', { name: 'Level 48, locked' })).toHaveAttribute('aria-disabled', 'true')
  await expect(screen.getByLabel('Stars: 137')).toBeVisible()
  await expect(screen.getByRole('img', { name: 'Page: 3 / 6' })).toBeAttached()
  await expect(page.locator('.game-host')).toBeHidden()
})

test('stars of stored levels beyond the game\'s count are left out of the total', async ({ page }) => {
  const stored = profile({ results: { 1: { stars: 2, best: 5 }, 50: { stars: 3, best: 5 } }, unlockedLevel: 2, firstVisit: '2026-01-01' })
  await openShell(page, { testGame: true, today: '2026-01-01', stored })
  await page.getByRole('button', { name: 'Levels' }).click()
  await expect(page.getByRole('region', { name: 'Select a level' }).getByLabel('Stars: 2', { exact: true })).toBeVisible()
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
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 45')
  await expect(page.locator('.game-host')).toBeVisible()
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
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 47')
})

test('Back and Esc return to the title screen', async ({ page }) => {
  const screen = await openWithProgress(page)
  await screen.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { name: gameConfig.name })).toBeVisible()
  await page.getByRole('button', { name: 'Levels' }).click()
  await expect(screen).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(screen).toBeHidden()
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
})
