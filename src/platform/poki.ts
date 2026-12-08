// Poki adapter for HTML5 SDK v2: https://developers.poki.com/guide/sdk-html5

import type { Platform } from './contract.ts'
import { createPortalLifecycle } from './portal.ts'

export interface PokiSdk {
  init(): Promise<unknown>
  gameLoadingFinished(): void
  gameplayStart(): void
  gameplayStop(): void
  /** Resolves when the break is over; not every break shows an ad, only `onStart` tells that one ran. */
  commercialBreak(onStart: () => void): Promise<unknown>
  /** Resolves with true when the player watched the whole video and earned the prize. */
  rewardedBreak(onStart: () => void): Promise<boolean>
  /** The player's language as a lowercase base code (`en` for `en-US`); the docs list it as synchronous. */
  getLanguage(): string
  measure?(category: string, what: string, action: string): void
}

const levelActions = {
  level_start: 'start',
  level_restart: 'restart',
  level_win: 'complete',
  level_fail: 'fail',
  level_exit: 'exit',
} as const

export function createPokiPlatform(sdk: PokiSdk): Platform {
  const lifecycle = createPortalLifecycle({
    id: 'poki',
    adsSupported: true,
    // Poki measures loading from the page start and only wants to hear its end.
    loadingStart: () => undefined,
    loadingStop: () => sdk.gameLoadingFinished(),
    gameplayStart: () => sdk.gameplayStart(),
    gameplayStop: () => sdk.gameplayStop(),
    showAd(kind, finish) {
      let started = false
      const onStart = () => {
        started = true
      }
      const failed = () => finish('error')
      if (kind === 'interstitial') {
        sdk.commercialBreak(onStart).then(() => finish(started ? 'completed' : 'unavailable'), failed)
        return
      }
      sdk.rewardedBreak(onStart).then((success) => {
        if (success) finish('completed')
        else finish(started ? 'cancelled' : 'unavailable')
      }, failed)
    },
  })

  return {
    ...lifecycle,
    language: sdk.getLanguage(),
    watchPortalMute(listener) {
      listener(false)
      return () => undefined
    },
    record(event) {
      if (event.type === 'ad_request' || event.type === 'ad_outcome') return
      sdk.measure?.('level', String(event.level), levelActions[event.type])
    },
    reportProgress: () => undefined,
  }
}
