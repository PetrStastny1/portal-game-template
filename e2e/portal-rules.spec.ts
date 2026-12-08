// Portal rules from docs/release/CHECKLIST.md, section 7 (CrazyGames and Poki) that the shell keeps for every game: pause
// keys, skippable tutorial, reward button, language from the portal, blocked storage, no own full screen, 16:9 on Poki.

import type { Page } from '@playwright/test'

declare global {
  interface Window {
    __fullscreenCalls?: number
  }
}
import { expect, openShell, platformSignals, profile, test, testGameCalls } from './support/shell.ts'

test.use({ locale: 'en-US' })

const returning = { testGame: true, today: '2026-12-01', stored: profile({ results: { 1: { stars: 2, best: 9 } }, unlockedLevel: 2 }) }
const pauseWindow = (page: Page) => page.getByRole('dialog', { name: 'Paused' })

test.describe('pause keys', () => {
  test('P, Space and Escape pause a running level, P and Escape resume it', async ({ page }) => {
    await openShell(page, { testGame: true, platform: { ads: false } })
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await expect.poll(() => platformSignals(page).then((signals) => signals.at(-1))).toBe('gameplayStart')

    for (const [key, closes] of [['p', 'p'], ['Space', 'Escape'], ['Escape', 'Escape']] as const) {
      await page.keyboard.press(key)
      await expect(pauseWindow(page)).toBeVisible()
      expect((await platformSignals(page)).at(-1)).toBe('gameplayStop')
      await page.keyboard.press(closes)
      await expect(pauseWindow(page)).toBeHidden()
      await expect.poll(() => platformSignals(page).then((signals) => signals.at(-1))).toBe('gameplayStart')
    }
  })

  test('Space on a focused button presses it instead of pausing, and a held key does not loop', async ({ page }) => {
    await openShell(page, { testGame: true, platform: { ads: false } })
    await page.keyboard.press('Escape')
    await expect(pauseWindow(page)).toBeVisible()
    await pauseWindow(page).getByRole('button', { name: 'Resume' }).focus()
    await page.keyboard.press('Space')
    await expect(pauseWindow(page)).toBeHidden()

    await page.keyboard.down('p')
    await page.keyboard.down('p')
    await page.keyboard.down('p')
    await page.keyboard.up('p')
    await expect(pauseWindow(page)).toBeVisible()
  })

  test('Ctrl+P and P typed into a text field do not pause', async ({ page }) => {
    await openShell(page, { testGame: true, platform: { ads: false } })
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await page.keyboard.press('Control+p')
    await expect(pauseWindow(page)).toBeHidden()
    await page.evaluate(() => {
      const field = document.createElement('input')
      field.id = 'typing'
      document.body.append(field)
      field.focus()
    })
    await page.keyboard.press('p')
    await expect(pauseWindow(page)).toBeHidden()
  })

  test('P does nothing in the other windows, Space does nothing outside a level', async ({ page }) => {
    await openShell(page, { ...returning, platform: { ads: false } })
    await page.keyboard.press('Space')
    await page.keyboard.press('p')
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
    await page.getByRole('button', { name: 'Play' }).click()
    await page.evaluate(() => window.__testGame!.win(3, 7))
    const result = page.getByRole('dialog', { name: 'Level complete' })
    await expect(result).toBeVisible()
    await page.keyboard.press('p')
    await expect(result).toBeVisible()
  })
})

test('the game can offer a tutorial skip, the player skips it once and the button goes away', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false } })
  const skip = page.getByRole('button', { name: 'Skip tutorial' })
  await expect(skip).toBeHidden()
  await page.evaluate(() => window.__testGame!.offerTutorialSkip())
  await expect(skip).toBeVisible()
  await skip.click()
  await expect(skip).toBeHidden()
  expect(await testGameCalls(page)).toContain('tutorial skipped')
})

test('a tutorial skip goes away when the level ends or restarts', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false } })
  const skip = page.getByRole('button', { name: 'Skip tutorial' })
  await page.evaluate(() => window.__testGame!.offerTutorialSkip())
  await expect(skip).toBeVisible()
  await page.evaluate(() => window.__testGame!.lose())
  await expect(skip).toBeHidden()
  await page.getByRole('dialog', { name: 'Level failed' }).getByRole('button', { name: 'Try again' }).click()
  await page.evaluate(() => window.__testGame!.offerTutorialSkip())
  await expect(skip).toBeVisible()
  await page.getByRole('button', { name: 'Pause' }).click()
  await pauseWindow(page).getByRole('button', { name: 'Restart' }).click()
  await expect(skip).toBeHidden()
})

test('a tutorial skip does not stay on the screen after the level is left', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false } })
  await page.evaluate(() => window.__testGame!.offerTutorialSkip())
  await page.getByRole('button', { name: 'Pause' }).click()
  await pauseWindow(page).getByRole('button', { name: 'Levels' }).click()
  await expect(page.getByRole('button', { name: 'Skip tutorial' })).toBeHidden()
})

test('the reward button has the clapper icon, is not green and has the plain claim next to it, at least as large', async ({ page }) => {
  const stored = profile({ results: { 1: { stars: 3, best: 5 } }, unlockedLevel: 2 })
  await openShell(page, { testGame: true, today: '2026-12-02', stored, platform: { ads: true } })
  const daily = page.getByRole('dialog', { name: 'Daily reward' })
  const reward = daily.getByRole('button', { name: 'Double it with an ad' })
  const claim = daily.getByRole('button', { name: 'Claim' })
  await expect(reward.locator('.icon-rewarded')).toBeVisible()
  const [r, g, b] = await reward.evaluate((button) => getComputedStyle(button).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map(Number))
  expect(g > r && g > b, `background rgb(${r}, ${g}, ${b}) must not be green`).toBe(false)
  const [rewardBox, claimBox] = [await reward.boundingBox(), await claim.boundingBox()]
  expect(claimBox!.width).toBeGreaterThanOrEqual(rewardBox!.width - 1)
  expect(claimBox!.height).toBeGreaterThanOrEqual(rewardBox!.height - 1)
})

test.describe('language from the portal', () => {
  test.use({ locale: 'en-US' })

  test('the portal language wins over the browser, a saved choice wins over both', async ({ page }) => {
    await openShell(page, { ...returning, platform: { ads: false, language: 'cs-CZ' } })
    await expect(page.getByRole('button', { name: 'Hrát' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  })

  test('an unsupported portal language falls back to the browser language', async ({ page }) => {
    await openShell(page, { ...returning, platform: { ads: false, language: 'de-DE' } })
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  })

  test('a saved choice wins', async ({ page }) => {
    const stored = profile({ ...returning.stored, settings: { music: true, effects: true, vibration: true, language: 'en' } })
    await openShell(page, { ...returning, stored, platform: { ads: false, language: 'cs-CZ' } })
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  })
})

test('with blocked storage the game starts in level 1, warns once and the title tells progress may be lost', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()))
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      Storage.prototype[method] = () => {
        throw new DOMException('blocked', 'SecurityError')
      }
    }
  })
  await openShell(page, { testGame: true })
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  await page.evaluate(() => window.__testGame!.win(3, 7))
  await page.getByRole('dialog', { name: 'Level complete' }).getByRole('button', { name: 'Levels' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByText(/progress/i).first()).toBeVisible()
  expect(warnings.filter((text) => text.includes('Progress cannot be saved'))).toHaveLength(1)
})

test('the shell has no full screen button and never asks for full screen', async ({ page }) => {
  await page.addInitScript(() => {
    window.__fullscreenCalls = 0
    Element.prototype.requestFullscreen = () => {
      window.__fullscreenCalls = (window.__fullscreenCalls ?? 0) + 1
      return Promise.resolve()
    }
  })
  await openShell(page, { ...returning, platform: { ads: false } })
  const fullscreen = page.getByRole('button', { name: /full ?screen/i })
  await expect(fullscreen).toHaveCount(0)
  await page.getByRole('button', { name: 'Play' }).click()
  await page.keyboard.press('Escape')
  await expect(fullscreen).toHaveCount(0)
  expect(await page.evaluate(() => window.__fullscreenCalls)).toBe(0)
})

// Poki shows the game in a 16:9 frame and tests it at these sizes (developers.poki.com, Requirements).
for (const size of [{ width: 640, height: 360 }, { width: 836, height: 470 }, { width: 1031, height: 580 }]) {
  test(`at the Poki size ${size.width}×${size.height} the screens and windows fit without scrolling`, async ({ page }) => {
    await page.setViewportSize(size)
    await openShell(page, { ...returning, platform: { ads: false } })
    const fits = async (label: string) => {
      const overflow = await page.evaluate(() => {
        const inside = (element: Element) => {
          const box = element.getBoundingClientRect()
          return box.width === 0 || (box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1)
        }
        const controls = [...document.querySelectorAll('button, [role="dialog"]')].filter((element) => !element.closest('[hidden]') && element.getClientRects().length > 0)
        return {
          scroll: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
          outside: controls.filter((element) => !inside(element)).map((element) => element.textContent?.trim() || element.getAttribute('aria-label')),
        }
      })
      expect(overflow, label).toEqual({ scroll: false, outside: [] })
    }
    await fits('title')
    await page.getByRole('button', { name: 'Levels' }).click()
    await fits('level select')
    await page.getByRole('button', { name: 'Back' }).click()
    await page.getByRole('button', { name: 'Play' }).click()
    await fits('level')
    await page.keyboard.press('Escape')
    await fits('pause')
    await page.keyboard.press('Escape')
    await page.evaluate(() => window.__testGame!.win(3, 7))
    await expect(page.getByRole('dialog', { name: 'Level complete' })).toBeVisible()
    await fits('result')
  })
}
