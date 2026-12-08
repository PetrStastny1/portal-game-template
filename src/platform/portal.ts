// The part of a portal adapter that is the same on every portal: gameplay signals held until the loading end and
// merged, gameplay stopped while an ad request is open, one open request at a time, and a request that resolves once
// even when the SDK never answers. crazygames.ts and poki.ts only translate these calls into their SDK.

import type { AdKind, AdOutcome, Platform } from './contract.ts'

/**
 * An SDK that never reports the end of an ad would keep the game muted and locked for good. Portal videos last up to
 * about 30 s and loading, a slow network and the end card can double that, so 90 s cuts off no real ad (a cut-off
 * rewarded video would cost the player the prize) and still frees a stuck game.
 */
export const adTimeLimitMs = 90_000

/** The calls of one portal SDK the shared part needs. */
export interface PortalSession {
  readonly id: 'crazygames' | 'poki'
  readonly adsSupported: boolean
  loadingStart(): void
  loadingStop(): void
  gameplayStart(): void
  gameplayStop(): void
  /** Shows the ad and calls `finish` with its outcome; calls after the first one are ignored. May throw. */
  showAd(kind: AdKind, finish: (outcome: AdOutcome) => void): void
}

export type PortalLifecycle = Pick<
  Platform,
  'id' | 'loadingStart' | 'loadingStop' | 'gameplayStart' | 'gameplayStop' | 'supportsAd' | 'requestAd'
>

export function createPortalLifecycle(session: PortalSession): PortalLifecycle {
  // Portals expect gameplay events only after the loading end, so the requested state waits until then.
  let loaded = false
  let wantsGameplay = false
  // What the SDK received last, so it never gets two starts or a stop without a start.
  let sentGameplay = false
  let adOpen = false

  function syncGameplay(): void {
    const gameplay = wantsGameplay && !adOpen
    if (!loaded || gameplay === sentGameplay) return
    sentGameplay = gameplay
    if (gameplay) session.gameplayStart()
    else session.gameplayStop()
  }

  return {
    id: session.id,
    loadingStart: () => session.loadingStart(),
    loadingStop() {
      if (loaded) return
      loaded = true
      session.loadingStop()
      syncGameplay()
    },
    gameplayStart() {
      wantsGameplay = true
      syncGameplay()
    },
    gameplayStop() {
      wantsGameplay = false
      syncGameplay()
    },
    supportsAd: () => session.adsSupported,
    requestAd(kind) {
      if (!session.adsSupported || adOpen) return Promise.resolve('unavailable')
      adOpen = true
      syncGameplay()
      return new Promise((resolve) => {
        let settled = false
        const finish = (outcome: AdOutcome) => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          adOpen = false
          syncGameplay()
          resolve(outcome)
        }
        const timer = setTimeout(() => finish('error'), adTimeLimitMs)
        // An SDK that throws on the request is a failed ad; the game must not stay locked.
        try {
          session.showAd(kind, finish)
        } catch {
          finish('error')
        }
      })
    },
  }
}
