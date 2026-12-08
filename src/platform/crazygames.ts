// CrazyGames adapter for HTML5 SDK v3: https://docs.crazygames.com/sdk/intro/ (game, video-ads, data).

import { gameConfig } from '../config.ts'
import type { AdOutcome, KeyValueStore, Platform } from './contract.ts'
import { createPortalLifecycle } from './portal.ts'

interface CrazyGamesSettings {
  muteAudio: boolean
}

type SettingsListener = (settings: CrazyGamesSettings) => void

export interface CrazyGamesSdk {
  init(): Promise<void>
  /** `uninitialized` until `init()` resolves; on `disabled` domains every other SDK call throws. */
  readonly environment: 'uninitialized' | 'local' | 'crazygames' | 'disabled'
  readonly ad: {
    // The docs do not say whether the HTML5 call returns a promise, so a returned rejection is handled too.
    requestAd(
      kind: 'midgame' | 'rewarded',
      callbacks: { adStarted(): void; adFinished(): void; adError(error: unknown): void },
    ): unknown
  }
  /** Progress Save; every method throws `dataModuleDisabled` until the game's submission enables it. */
  readonly data: KeyValueStore
  /** `systemInfo.locale` is the field the docs name for choosing the game's language, e.g. `en-US`. */
  readonly user: { readonly systemInfo: { readonly locale: string } }
  readonly game: {
    loadingStart(): void
    loadingStop(): void
    gameplayStart(): void
    gameplayStop(): void
    reportGameCompletedPercentage?(percentage: number): void
    readonly settings: CrazyGamesSettings
    addSettingsChangeListener(listener: SettingsListener): void
    removeSettingsChangeListener(listener: SettingsListener): void
  }
}

// Documented error codes: no ad was shown, which is not an SDK failure. Everything else (`other`) is an error.
const noAdCodes = new Set(['adsDisabled', 'unfilled', 'adblock', 'adCooldown'])

function adFailure(cause: unknown): AdOutcome {
  const code = typeof cause === 'object' && cause !== null && 'code' in cause ? cause.code : undefined
  return typeof code === 'string' && noAdCodes.has(code) ? 'unavailable' : 'error'
}

// Any key works for the probe; a disabled module throws on every call.
function progressSave(sdk: CrazyGamesSdk): KeyValueStore | undefined {
  try {
    sdk.data.getItem(`${gameConfig.id}.profile`)
    return sdk.data
  } catch {
    return undefined
  }
}

/** `basicLaunch`: Basic Launch shows no ads, so the adapter never asks for one. */
export function createCrazyGamesPlatform(sdk: CrazyGamesSdk, basicLaunch: boolean): Platform {
  const lifecycle = createPortalLifecycle({
    id: 'crazygames',
    adsSupported: !basicLaunch,
    loadingStart: () => sdk.game.loadingStart(),
    loadingStop: () => sdk.game.loadingStop(),
    gameplayStart: () => sdk.game.gameplayStart(),
    gameplayStop: () => sdk.game.gameplayStop(),
    showAd(kind, finish) {
      // Without adError the SDK would call adFinished on a failed rewarded ad and the player would get the prize.
      let request: unknown
      try {
        request = sdk.ad.requestAd(kind === 'interstitial' ? 'midgame' : 'rewarded', {
          adStarted: () => undefined,
          adFinished: () => finish('completed'),
          adError: (error) => finish(adFailure(error)),
        })
      } catch (cause) {
        finish(adFailure(cause))
        return
      }
      Promise.resolve(request).catch((cause: unknown) => finish(adFailure(cause)))
    },
  })

  return {
    ...lifecycle,
    store: progressSave(sdk),
    language: sdk.user.systemInfo.locale,
    watchPortalMute(listener) {
      let muted = sdk.game.settings.muteAudio
      listener(muted)
      // The listener hears every settings change; only a change of muteAudio concerns the game.
      const onChange: SettingsListener = (settings) => {
        if (settings.muteAudio === muted) return
        muted = settings.muteAudio
        listener(muted)
      }
      sdk.game.addSettingsChangeListener(onChange)
      return () => sdk.game.removeSettingsChangeListener(onChange)
    },
    record: () => undefined,
    // The SDK takes whole percentages and must get 100 only at real completion.
    reportProgress: (percentage) => sdk.game.reportGameCompletedPercentage?.(Math.floor(percentage)),
  }
}
