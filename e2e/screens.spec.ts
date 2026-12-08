// Screens and windows of the shell around the contract-only test game: title, settings, pause, result, daily reward,
// start error and the development control.

import type { Page } from '@playwright/test'
import { gameConfig } from '../src/config.ts'
import { expect, openShell, platformSignals, profile, profileKey, test, testGameCalls } from './support/shell.ts'

test.use({ locale: 'en-US' })

const storedProfile = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), profileKey)
const resultWindow = (page: Page) => page.getByRole('dialog', { name: 'Level complete' })

/** A returning player on the day of the first visit: the title screen without the daily reward window. */
const returning = { testGame: true, today: '2026-12-01', stored: profile({ results: { 1: { stars: 2, best: 9 } }, unlockedLevel: 2 }) }

test('Play on the title screen opens the first level without a win', async ({ page }) => {
  await openShell(page, returning)
  await expect(page.getByRole('heading', { name: gameConfig.name })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByLabel('Coins: 0')).toBeVisible()
  await page.getByRole('button', { name: 'Play' }).click()
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 2')
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
})

test("the game's title scene runs only while the title screen is visible, and Play stays the largest control", async ({ page }) => {
  await openShell(page, returning)
  await expect(page.locator('.title-scene[data-scene="test"]')).toHaveCount(1)
  await expect.poll(() => testGameCalls(page)).toEqual(expect.arrayContaining(['titleScene.create', 'titleScene.resize true', 'titleScene.resume']))
  const play = await page.getByRole('button', { name: 'Play' }).boundingBox()
  const levels = await page.getByRole('button', { name: 'Levels' }).boundingBox()
  const settings = await page.getByRole('button', { name: 'Settings' }).boundingBox()
  expect(play && levels && settings && play.width * play.height > 4 * Math.max(levels.width * levels.height, settings.width * settings.height)).toBe(true)
  await page.getByRole('button', { name: 'Play' }).click()
  await expect.poll(() => testGameCalls(page)).toContain('titleScene.pause')
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Levels' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect.poll(async () => (await testGameCalls(page)).filter((call) => call === 'titleScene.resume').length).toBe(2)
})

test('on a short landscape phone Play, Levels and Settings stay inside the window', async ({ page }) => {
  for (const size of [{ width: 568, height: 320 }, { width: 740, height: 360 }]) {
    await page.setViewportSize(size)
    await openShell(page, returning)
    for (const name of ['Play', 'Levels', 'Settings']) {
      const box = await page.getByRole('button', { name }).boundingBox()
      expect(box && box.y >= 0 && box.y + box.height <= size.height && box.x >= 0 && box.x + box.width <= size.width, `${name} at ${size.width}x${size.height}`).toBe(true)
    }
  }
})

test('settings switch the sound and vibration and change the language at once', async ({ page }) => {
  await openShell(page, returning)
  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('switch', { name: 'Music' }).click()
  await settings.getByRole('switch', { name: 'Sound effects' }).click()
  await expect(settings.getByRole('switch', { name: 'Music' })).toHaveAttribute('aria-checked', 'false')
  // A desktop browser cannot vibrate, so there is no switch for it.
  await expect(settings.getByRole('switch', { name: 'Vibration' })).toHaveCount(0)
  expect((await storedProfile(page)).settings).toEqual({ music: false, effects: false, vibration: true })

  await settings.getByLabel('Language').focus()
  await settings.getByLabel('Language').selectOption('cs')
  const czech = page.getByRole('dialog', { name: 'Nastavení' })
  await expect(czech.getByRole('switch', { name: 'Hudba' })).toHaveAttribute('aria-checked', 'false')
  await expect(czech.getByLabel('Jazyk')).toBeFocused()
  await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  expect((await storedProfile(page)).settings.language).toBe('cs')
  expect(await testGameCalls(page)).toContain('languageChanged cs Hrát')
  await czech.getByRole('button', { name: 'Zavřít' }).click()
  await expect(page.getByRole('button', { name: 'Hrát' })).toBeVisible()
})

test.describe('on a phone that vibrates', () => {
  test('the settings offer the vibration switch', async ({ page }) => {
    // Desktop engines lack a touch screen (WebKit also the vibration function), so the test gives them both.
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { configurable: true, get: () => 5 })
      Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: () => true })
    })
    await openShell(page, returning)
    await page.getByRole('button', { name: 'Settings' }).click()
    const vibration = page.getByRole('dialog', { name: 'Settings' }).getByRole('switch', { name: 'Vibration' })
    await vibration.click()
    await expect(vibration).toHaveAttribute('aria-checked', 'false')
    expect((await storedProfile(page)).settings.vibration).toBe(false)
  })
})

test('the pause restarts the level, opens the settings and leads to the level select', async ({ page }) => {
  await openShell(page, { ...returning, platform: { ads: false } })
  await page.getByRole('button', { name: 'Play' }).click()
  const pause = page.getByRole('dialog', { name: 'Paused' })
  await page.getByRole('button', { name: 'Pause' }).click()
  await pause.getByRole('button', { name: 'Restart' }).click()
  await expect(pause).toBeHidden()
  expect((await testGameCalls(page)).slice(-2)).toEqual(['restart', 'resume'])

  await page.getByRole('button', { name: 'Pause' }).click()
  await pause.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close' }).click()
  await expect(pause).toBeVisible()
  await pause.getByRole('button', { name: 'Levels' }).click()
  await expect(page.getByRole('region', { name: 'Select a level' })).toBeVisible()
  expect((await platformSignals(page)).at(-1)).toBe('gameplayStop')
})

test('a win shows stars, score and best score and saves progress and coins', async ({ page }) => {
  await openShell(page, { testGame: true })
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 1')
  await page.evaluate(() => window.__testGame!.win(2, 7))
  const result = resultWindow(page)
  await expect(result.getByRole('img', { name: 'Stars: 2' })).toBeVisible()
  await expect(result.getByText('Score: 7')).toBeVisible()
  await expect(result.getByText('Best: 7')).toBeVisible()
  await expect(result.getByText('Coins earned: 10')).toBeVisible()
  expect(await storedProfile(page)).toMatchObject({ results: { 1: { stars: 2, best: 7 } }, unlockedLevel: 2, coins: 10 })

  await result.getByRole('button', { name: 'Play again' }).click()
  await page.evaluate(() => window.__testGame!.win(3, 9))
  await expect(result.getByText('Score: 9')).toBeVisible()
  await expect(result.getByText('Best: 7')).toBeVisible()
  await expect(result.getByText('Coins earned: 5')).toBeVisible()
  expect(await storedProfile(page)).toMatchObject({ results: { 1: { stars: 3, best: 7 } }, coins: 15 })

  await result.getByRole('button', { name: 'Play again' }).click()
  await page.evaluate(() => window.__testGame!.win(3, 8))
  await expect(result.getByText('Score: 8')).toBeVisible()
  await expect(result.getByText(/Coins earned/)).toHaveCount(0)

  await result.getByRole('button', { name: 'Next level' }).click()
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 2')
})

test('a loss offers Try again, and the last level offers no next one', async ({ page }) => {
  await openShell(page, { ...returning, stored: profile({ unlockedLevel: 3, results: { 1: { stars: 3, best: 5 }, 2: { stars: 3, best: 5 } } }) })
  await page.getByRole('button', { name: 'Play' }).click()
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 3')
  await page.evaluate(() => window.__testGame!.lose())
  const failed = page.getByRole('dialog', { name: 'Level failed' })
  await failed.getByRole('button', { name: 'Try again' }).click()
  await expect(failed).toBeHidden()
  expect(await testGameCalls(page)).toContain('restart')
  await page.evaluate(() => window.__testGame!.win(1, 30))
  await expect(resultWindow(page).getByRole('button', { name: 'Play again' })).toBeVisible()
  await expect(resultWindow(page).getByRole('button', { name: 'Next level' })).toHaveCount(0)
  await resultWindow(page).getByRole('button', { name: 'Levels' }).click()
  await expect(page.getByRole('region', { name: 'Select a level' })).toBeVisible()
})

test.describe('daily reward', () => {
  const stored = profile({ results: { 1: { stars: 3, best: 5 } }, unlockedLevel: 2, firstVisit: '2026-12-01' })

  test('a later day than the first visit shows the window and the claim adds the coins', async ({ page }) => {
    await openShell(page, { testGame: true, today: '2026-12-02', stored, platform: { ads: false } })
    const daily = page.getByRole('dialog', { name: 'Daily reward' })
    await expect(daily).toBeVisible()
    await expect(daily.locator('[aria-current="date"]')).toHaveAccessibleName('Day 1, Coins: 10')
    // Without ads there is no doubling.
    await expect(daily.getByRole('button', { name: 'Double it with an ad' })).toHaveCount(0)
    await daily.getByRole('button', { name: 'Claim' }).click()
    await expect(daily).toBeHidden()
    await expect(page.getByLabel('Coins: 10')).toBeVisible()
    expect(await storedProfile(page)).toMatchObject({ coins: 10, daily: { date: '2026-12-02', day: 1 } })
  })

  test('the next day continues the row and a claimed day shows no window', async ({ page }) => {
    await openShell(page, { testGame: true, today: '2026-12-03', stored: { ...stored, daily: { date: '2026-12-02', day: 1 } } })
    const daily = page.getByRole('dialog', { name: 'Daily reward' })
    await expect(daily.locator('[aria-current="date"]')).toHaveAccessibleName('Day 2, Coins: 15')
    await daily.getByRole('button', { name: 'Claim' }).click()
    await expect(daily).toBeHidden()

    await openShell(page, { testGame: true, today: '2026-12-03', stored: { ...stored, daily: { date: '2026-12-03', day: 2 } } })
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  // Closing the window must not forfeit the reward.
  const closers = {
    'the close button': (page: Page) => page.getByRole('dialog', { name: 'Daily reward' }).getByRole('button', { name: 'Close' }).click(),
    Esc: (page: Page) => page.keyboard.press('Escape'),
    'a click outside the window': (page: Page) => page.locator('.modal').click({ position: { x: 4, y: 4 } }),
  }
  for (const [name, close] of Object.entries(closers)) {
    test(`closing the window with ${name} claims the reward`, async ({ page }) => {
      await openShell(page, { testGame: true, today: '2026-12-02', stored, platform: { ads: false } })
      await expect(page.getByRole('dialog', { name: 'Daily reward' })).toBeVisible()
      await close(page)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByLabel('Coins: 10')).toBeVisible()
      expect(await storedProfile(page)).toMatchObject({ coins: 10, daily: { date: '2026-12-02', day: 1 } })
    })
  }

  test('the day of the first visit shows no window', async ({ page }) => {
    await openShell(page, { testGame: true, today: '2026-12-01', stored })
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('a rewarded ad doubles the coins only when it completes', async ({ page }) => {
    await openShell(page, { testGame: true, today: '2026-12-02', stored, platform: { ads: true } })
    const daily = page.getByRole('dialog', { name: 'Daily reward' })
    await daily.getByRole('button', { name: 'Double it with an ad' }).click()
    await expect.poll(async () => (await platformSignals(page)).at(-1)).toBe('requestAd rewarded')
    await page.evaluate(() => window.__platform!.finishAd('cancelled'))
    await expect(daily.getByRole('status')).toHaveText('No ad is available right now. Please try again later.')
    expect((await storedProfile(page)).coins).toBe(0)

    await daily.getByRole('button', { name: 'Double it with an ad' }).click()
    await expect.poll(async () => (await platformSignals(page)).filter((signal) => signal === 'requestAd rewarded')).toHaveLength(2)
    await page.evaluate(() => window.__platform!.finishAd('completed'))
    await expect(daily).toBeHidden()
    expect((await storedProfile(page)).coins).toBe(20)
    await expect(page.getByLabel('Coins: 20')).toBeVisible()
  })
})

test('a game that fails to start shows the error window, and Try again repeats the failed step', async ({ page, errors }) => {
  await openShell(page, { testGame: true, failures: { create: 1, startLevel: 1 } })
  const failure = page.getByRole('dialog', { name: 'The game could not start' })
  await failure.getByRole('button', { name: 'Try again' }).click()
  await expect(failure).toBeVisible()
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 1')
  await failure.getByRole('button', { name: 'Try again' }).click()
  await expect(failure).toBeHidden()
  const calls = await testGameCalls(page)
  expect(calls.filter((call) => call === 'create')).toHaveLength(2)
  expect(calls.filter((call) => call === 'startLevel 1')).toHaveLength(2)
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  // The failures stay visible to developers as uncaught errors.
  expect(errors.splice(0).filter((error) => !error.includes('Test game:'))).toEqual([])
})

test('the development control opens a level past the title and the daily reward and plays its solution', async ({ page }) => {
  await openShell(page, { testGame: true, today: '2026-12-05', stored: profile({ unlockedLevel: 3 }) })
  await expect(page.getByRole('dialog', { name: 'Daily reward' })).toBeVisible()
  await expect(page.evaluate(() => window.__gameTestControl!.openLevel(4))).rejects.toThrow('outside')
  await page.evaluate(() => window.__gameTestControl!.openLevel(2))
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  await page.evaluate(() => window.__gameTestControl!.playSolution())
  await expect(resultWindow(page).getByRole('img', { name: 'Stars: 3' })).toBeVisible()

  // Play again from the result keeps the level open for another playback.
  await resultWindow(page).getByRole('button', { name: 'Play again' }).click()
  await page.evaluate(() => window.__gameTestControl!.playSolution())
  await resultWindow(page).getByRole('button', { name: 'Levels' }).click()
  await expect(page.evaluate(() => window.__gameTestControl!.playSolution())).rejects.toThrow('No level is open')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.evaluate(() => window.__gameTestControl!.playSolution())).rejects.toThrow('No level is open')
})

test.describe('language', () => {
  test.use({ locale: 'cs-CZ' })

  test('follows the browser', async ({ page }) => {
    await openShell(page, returning)
    await expect(page.getByRole('button', { name: 'Hrát' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs')
  })
})

test.describe('an unsupported browser language', () => {
  test.use({ locale: 'de-DE' })

  test('falls back to English', async ({ page }) => {
    await openShell(page, returning)
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('windows appear without animation', async ({ page }) => {
    await openShell(page, returning)
    await page.getByRole('button', { name: 'Settings' }).click()
    const window = page.getByRole('dialog', { name: 'Settings' })
    await expect(window).toBeVisible()
    expect(await window.evaluate((element) => getComputedStyle(element).animationDuration)).toBe('0s')
  })
})
