// Shared set-up of the shell tests: a console that must stay clean, a contract-only game, a recording platform,
// stored profiles and a hidden tab.

import { test as base, expect, type Page } from '@playwright/test'
import type { AdOutcome, GameEvent } from '../../src/platform/contract.ts'
import { profileKey } from '../../src/save/profile.ts'
import type { LocalDate, Profile } from '../../src/save/contract.ts'
import type { InterstitialRules } from '../../src/shell/interstitial.ts'
import type { TestGameFailures } from './testGame.ts'

export { expect }

/** Fails every test with an unexpected console error; a test that expects one removes it from `errors`. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      page.on('pageerror', (error) => errors.push(error.message))
      await use(errors)
      expect(errors).toEqual([])
    },
    { auto: true },
  ],
})

export { profileKey }

export function profile(change: Partial<Profile<null>> = {}): Profile<null> {
  return {
    version: 1,
    settings: { music: true, effects: true, vibration: true },
    results: {},
    unlockedLevel: 1,
    coins: 0,
    firstVisit: '2026-12-01',
    game: null,
    ...change,
  }
}

export interface ShellSetup {
  /** Stored in `localStorage` before the page loads; absent means a first launch. */
  stored?: Profile<null>
  today?: LocalDate
  /** Replaces the game with e2e/support/testGame.ts. */
  testGame?: boolean
  failures?: TestGameFailures
  /** Replaces `gameConfig.interstitial`; without it the template's defaults apply. */
  interstitial?: InterstitialRules
  /** Installs the recording platform from `recordingPlatform`. */
  platform?: PlatformSetup
}

export interface PlatformSetup {
  ads: boolean
  /** The platform keeps the profile in its own store instead of `localStorage`. */
  store?: boolean
  portalMuted?: boolean
  /** The language the portal reports (`Platform.language`). */
  language?: string
}

export type PlatformEntry = string | GameEvent

declare global {
  interface Window {
    __platformLog?: PlatformEntry[]
    __platform?: {
      setPortalMute(muted: boolean): void
      finishAd(outcome: AdOutcome): void
      readonly stored: Record<string, string>
    }
    /** Latest target level of every audio bus; empty until a gesture unlocked the sound. */
    __audioTargets?: number[]
  }
}

export async function openShell(page: Page, setup: ShellSetup = {}): Promise<void> {
  if (setup.testGame) {
    await page.route(/\/src\/game\/index\.ts(\?.*)?$/, (route) =>
      route.fulfill({ contentType: 'text/javascript', body: "export { testGame as game } from '/e2e/support/testGame.ts'" }),
    )
  }
  await page.addInitScript(
    ({ stored, today, failures, interstitial, key }) => {
      if (stored) localStorage.setItem(key, stored)
      if (today) window.__gameTestToday = today
      if (failures) window.__testGameFailures = failures
      if (interstitial) window.__gameTestInterstitial = interstitial
      // Records the bus levels the audio service fades to, so a test can tell whether the game is audible.
      const buses = new Map<AudioParam, number>()
      const setTarget = AudioParam.prototype.setTargetAtTime
      AudioParam.prototype.setTargetAtTime = function (value, startTime, timeConstant) {
        buses.set(this, value)
        window.__audioTargets = [...buses.values()]
        return setTarget.call(this, value, startTime, timeConstant)
      }
    },
    { stored: setup.stored && JSON.stringify(setup.stored), today: setup.today, failures: setup.failures, interstitial: setup.interstitial, key: profileKey },
  )
  if (setup.platform) await page.addInitScript(recordingPlatform, setup.platform)
  await page.goto('/')
}

/** Runs in the page: a platform that records every call and lets the test answer ads and switch the portal mute. */
function recordingPlatform(setup: PlatformSetup): void {
  const log: PlatformEntry[] = []
  const listeners = new Set<(muted: boolean) => void>()
  const stored: Record<string, string> = {}
  let muted = setup.portalMuted ?? false
  let finishAd: ((outcome: AdOutcome) => void) | undefined
  window.__platformLog = log
  window.__platform = {
    setPortalMute(next) {
      muted = next
      for (const listener of listeners) listener(muted)
    },
    finishAd: (outcome) => finishAd?.(outcome),
    stored,
  }
  window.__gameTestPlatform = {
    id: 'crazygames',
    language: setup.language,
    loadingStart: () => log.push('loadingStart'),
    loadingStop: () => log.push('loadingStop'),
    gameplayStart: () => log.push('gameplayStart'),
    gameplayStop: () => log.push('gameplayStop'),
    supportsAd: () => setup.ads,
    requestAd(kind) {
      log.push(`requestAd ${kind}`)
      return new Promise((resolve) => (finishAd = resolve))
    },
    watchPortalMute(listener) {
      listeners.add(listener)
      listener(muted)
      return () => listeners.delete(listener)
    },
    record: (event) => log.push(event),
    reportProgress: (percentage) => log.push(`reportProgress ${percentage}`),
    store: setup.store
      ? {
          getItem: (key) => stored[key] ?? null,
          setItem: (key, value) => (stored[key] = value),
          removeItem: (key) => delete stored[key],
        }
      : undefined,
  }
}

/** The platform's signals so far (loading, gameplay, ads, progress), in order. */
export async function platformSignals(page: Page): Promise<string[]> {
  const log = await page.evaluate(() => window.__platformLog ?? [])
  return log.filter((entry) => typeof entry === 'string')
}

/** The measurement events passed to `Platform.record`, in order. */
export async function platformEvents(page: Page): Promise<GameEvent[]> {
  const log = await page.evaluate(() => window.__platformLog ?? [])
  return log.filter((entry) => typeof entry !== 'string')
}

export const testGameCalls = (page: Page) => page.evaluate(() => window.__testGame?.calls ?? [])

/** True while any audio bus fades to an audible level. */
export const audible = (page: Page) => page.evaluate(() => (window.__audioTargets ?? []).some((level) => level > 0))

export async function setTabHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((hide) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hide })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hide ? 'hidden' : 'visible') })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
}
