// When a full-screen ad may appear between levels. The shell asks once per level won; a loss never asks.

export interface InterstitialRules {
  /** No ad while the level just won is this one or lower. */
  afterLevel: number
  /** At most one ad per this many levels won. */
  everyLevels: number
  /** Least time between two ads. */
  minIntervalMs: number
}

declare global {
  interface Window {
    /** Replaces `gameConfig.interstitial` in development; the e2e tests set it before the page loads. */
    __gameTestInterstitial?: InterstitialRules
  }
}

export interface InterstitialPolicy {
  /** Counts the win of `level` and says whether an ad may be shown now; a yes starts the waiting for the next ad. */
  allowAfterWin(level: number): boolean
}

/** `clock` returns milliseconds; it is injected so tests need no real waiting. */
export function createInterstitialPolicy(rules: InterstitialRules, clock: () => number): InterstitialPolicy {
  let levelsSinceAd = 0
  let lastAdAt: number | undefined
  return {
    allowAfterWin(level) {
      levelsSinceAd += 1
      const now = clock()
      const waited = lastAdAt === undefined || now - lastAdAt >= rules.minIntervalMs
      if (level <= rules.afterLevel || levelsSinceAd < rules.everyLevels || !waited) return false
      levelsSinceAd = 0
      lastAdAt = now
      return true
    },
  }
}
