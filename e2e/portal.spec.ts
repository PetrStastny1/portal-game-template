// Portal rules the shell keeps for every game: loading and gameplay signals, ads, mute and the portal's storage. The
// game is the contract-only test game and the platform records every call (e2e/support/shell.ts).

import type { Page } from '@playwright/test'
import { audible, expect, openShell, platformEvents, platformSignals, profile, profileKey, setTabHidden, test, testGameCalls } from './support/shell.ts'

test.use({ locale: 'en-US' })

const lastSignal = async (page: Page) => (await platformSignals(page)).at(-1)
const events = platformEvents

test('loading stops before gameplay starts and a first launch goes straight into level 1', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false } })
  await expect.poll(() => platformSignals(page)).toEqual(['loadingStart', 'loadingStop', 'gameplayStart'])
  expect(await events(page)).toEqual([{ type: 'level_start', level: 1 }])
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  const calls = await testGameCalls(page)
  expect(calls[0]).toBe('create')
  expect(calls[1]).toMatch(/^resize \d+x\d+@\d/)
  expect(calls.slice(2).filter((call) => !call.startsWith('resize'))).toEqual(['pause', 'startLevel 1', 'resume'])
})

test('gameplay stops for the pause, the game asking for it, a hidden tab and the menus', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false } })
  await expect.poll(() => lastSignal(page)).toBe('gameplayStart')
  const pause = page.getByRole('dialog', { name: 'Paused' })

  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(pause).toBeVisible()
  expect(await lastSignal(page)).toBe('gameplayStop')
  expect((await testGameCalls(page)).at(-1)).toBe('pause')
  await pause.getByRole('button', { name: 'Resume' }).click()
  await expect(pause).toBeHidden()
  expect(await lastSignal(page)).toBe('gameplayStart')
  expect((await testGameCalls(page)).at(-1)).toBe('resume')

  await page.keyboard.press('Escape')
  await expect(pause).toBeVisible()
  expect(await lastSignal(page)).toBe('gameplayStop')
  await page.keyboard.press('Escape')
  await expect(pause).toBeHidden()
  expect(await lastSignal(page)).toBe('gameplayStart')

  await page.evaluate(() => window.__testGame!.requestPause())
  await expect(pause).toBeVisible()
  expect(await lastSignal(page)).toBe('gameplayStop')
  await page.evaluate(() => window.__testGame!.requestPause())
  await pause.getByRole('button', { name: 'Close' }).click()
  expect(await lastSignal(page)).toBe('gameplayStart')

  await setTabHidden(page, true)
  expect(await lastSignal(page)).toBe('gameplayStop')
  await setTabHidden(page, false)
  // Back in the tab the pause waits for the player.
  await expect(pause).toBeVisible()
  expect(await lastSignal(page)).toBe('gameplayStop')

  await pause.getByRole('button', { name: 'Levels' }).click()
  await expect(page.getByRole('region', { name: 'Select a level' })).toBeVisible()
  expect(await lastSignal(page)).toBe('gameplayStop')
  expect((await events(page)).at(-1)).toEqual({ type: 'level_exit', level: 1 })
  const signals = await platformSignals(page)
  expect(signals.filter((entry, index) => entry === signals[index - 1])).toEqual([])
})

test('a tab hidden from the start holds gameplay and the sound until it is shown', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
  })
  await openShell(page, { testGame: true, platform: { ads: false } })
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 1')
  await expect.poll(() => platformSignals(page)).toEqual(['loadingStart', 'loadingStop'])
  expect((await testGameCalls(page)).filter((call) => call === 'pause' || call === 'resume')).toEqual(['pause'])
  // A gesture unlocks the sound, which stays silent while the tab is hidden.
  await page.locator('.game-host').click()
  await expect.poll(() => page.evaluate(() => window.__audioTargets?.length ?? 0)).toBeGreaterThan(0)
  expect(await audible(page)).toBe(false)

  await setTabHidden(page, false)
  expect(await platformSignals(page)).toEqual(['loadingStart', 'loadingStop', 'gameplayStart'])
  expect((await testGameCalls(page)).at(-1)).toBe('resume')
  await expect.poll(() => audible(page)).toBe(true)
  // The player never saw the level running, so no pause window waits for them.
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the level duration leaves out the pause', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false } })
  await expect.poll(() => lastSignal(page)).toBe('gameplayStart')
  await page.waitForTimeout(200)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1_500)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  await page.evaluate(() => window.__testGame!.win(3, 7))
  const win = (await events(page)).find((event) => event.type === 'level_win')
  expect(win).toMatchObject({ type: 'level_win', level: 1, stars: 3 })
  const duration = win && 'durationMs' in win ? win.durationMs : 0
  expect(duration).toBeGreaterThanOrEqual(400)
  expect(duration).toBeLessThan(1_500)
})

test('CrazyGames Basic Launch never asks for an ad', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false } })
  await expect.poll(() => lastSignal(page)).toBe('gameplayStart')
  await page.evaluate(() => window.__testGame!.win(3, 7))
  await page.getByRole('dialog', { name: 'Level complete' }).getByRole('button', { name: 'Next level' }).click()
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 2')
  expect((await platformSignals(page)).filter((entry) => entry.startsWith('requestAd'))).toEqual([])
})

// Every win may have an ad, so the tests below see the ad itself rather than the rules.
const everyWin = { afterLevel: 0, everyLevels: 1, minIntervalMs: 0 }

test('with the default rules no ad follows the first levels', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: true } })
  await expect.poll(() => lastSignal(page)).toBe('gameplayStart')
  await page.evaluate(() => window.__testGame!.win(3, 7))
  await page.getByRole('dialog', { name: 'Level complete' }).getByRole('button', { name: 'Next level' }).click()
  await expect.poll(() => testGameCalls(page)).toContain('startLevel 2')
  expect((await platformSignals(page)).filter((entry) => entry.startsWith('requestAd'))).toEqual([])
})

test('a lost level is never followed by an ad', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: true }, interstitial: everyWin })
  await expect.poll(() => lastSignal(page)).toBe('gameplayStart')
  await page.evaluate(() => window.__testGame!.lose())
  await page.getByRole('dialog', { name: 'Level failed' }).getByRole('button', { name: 'Try again' }).click()
  await expect.poll(() => testGameCalls(page)).toContain('restart')
  expect((await platformSignals(page)).filter((entry) => entry.startsWith('requestAd'))).toEqual([])
})

test('Full Launch and Poki show an interstitial between levels with the sound muted and input locked', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: true }, interstitial: everyWin })
  await expect.poll(() => lastSignal(page)).toBe('gameplayStart')
  // The first gesture unlocks the sound.
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect.poll(() => audible(page)).toBe(true)

  await page.evaluate(() => window.__testGame!.win(3, 7))
  await page.getByRole('dialog', { name: 'Level complete' }).getByRole('button', { name: 'Next level' }).click()
  await expect.poll(() => lastSignal(page)).toBe('requestAd interstitial')
  expect(await audible(page)).toBe(false)
  await expect(page.locator('#app')).toHaveJSProperty('inert', true)
  expect(await testGameCalls(page)).not.toContain('startLevel 2')
  expect((await testGameCalls(page)).at(-1)).toBe('pause')
  // A key during the ad opens nothing.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.evaluate(() => window.__platform!.finishAd('completed'))
  await expect.poll(() => lastSignal(page)).toBe('gameplayStart')
  expect(await testGameCalls(page)).toContain('startLevel 2')
  await expect(page.locator('#app')).toHaveJSProperty('inert', false)
  await expect.poll(() => audible(page)).toBe(true)
  const adEvents = (await events(page)).filter((event) => event.type.startsWith('ad_'))
  expect(adEvents).toEqual([
    { type: 'ad_request', kind: 'interstitial' },
    { type: 'ad_outcome', kind: 'interstitial', outcome: 'completed' },
  ])
  // Gameplay was stopped from the win until the next level, so the ad never ran during gameplay.
  const signals = (await platformSignals(page)).filter((signal) => !signal.startsWith('reportProgress'))
  expect(signals.slice(signals.indexOf('requestAd interstitial') - 1)).toEqual([
    'gameplayStop',
    'requestAd interstitial',
    'gameplayStart',
  ])
})

test('the portal mute and a hidden tab silence the game', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false } })
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect.poll(() => audible(page)).toBe(true)
  await page.evaluate(() => window.__platform!.setPortalMute(true))
  await expect.poll(() => audible(page)).toBe(false)
  await page.evaluate(() => window.__platform!.setPortalMute(false))
  await expect.poll(() => audible(page)).toBe(true)
  await setTabHidden(page, true)
  await expect.poll(() => audible(page)).toBe(false)
  await setTabHidden(page, false)
  await expect.poll(() => audible(page)).toBe(true)
})

test('a game started while the portal mutes stays silent after the first gesture', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false, portalMuted: true } })
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect.poll(() => page.evaluate(() => window.__audioTargets?.length ?? 0)).toBeGreaterThan(0)
  expect(await audible(page)).toBe(false)
})

test('completion counts only the game\'s own levels', async ({ page }) => {
  const stored = profile({ results: { 2: { stars: 3, best: 5 }, 50: { stars: 3, best: 5 } }, unlockedLevel: 3 })
  await openShell(page, { testGame: true, today: '2026-12-01', stored, platform: { ads: false } })
  await expect.poll(() => page.evaluate(() => window.__gameTestControl !== undefined)).toBe(true)
  await page.evaluate(() => window.__gameTestControl!.openLevel(1))
  await page.evaluate(() => window.__testGame!.win(1, 9))
  expect((await platformSignals(page)).filter((entry) => entry.startsWith('reportProgress'))).toEqual(['reportProgress 66'])
})

test('progress goes to the portal store and completion is reported after the first win', async ({ page }) => {
  await openShell(page, { testGame: true, platform: { ads: false, store: true } })
  await expect.poll(() => lastSignal(page)).toBe('gameplayStart')
  await page.evaluate(() => window.__testGame!.win(2, 9))
  const stored = await page.evaluate((key) => window.__platform!.stored[key], profileKey)
  expect(JSON.parse(stored)).toMatchObject({ results: { 1: { stars: 2, best: 9 } }, unlockedLevel: 2, coins: 10 })
  expect(await page.evaluate((key) => localStorage.getItem(key), profileKey)).toBeNull()
  expect(await platformSignals(page)).toContain('reportProgress 33')

  await page.getByRole('dialog', { name: 'Level complete' }).getByRole('button', { name: 'Play again' }).click()
  await page.evaluate(() => window.__testGame!.win(3, 9))
  expect((await platformSignals(page)).filter((entry) => entry.startsWith('reportProgress'))).toEqual(['reportProgress 33'])
  expect((await events(page)).filter((event) => event.type !== 'level_win')).toEqual([
    { type: 'level_start', level: 1 },
    { type: 'level_restart', level: 1 },
  ])
})
