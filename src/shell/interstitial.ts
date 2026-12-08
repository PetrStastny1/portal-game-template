// Where a full-screen ad may be requested. How often one actually appears is the portal's decision (CrazyGames allows
// a midgame ad once per 3 minutes, Poki throttles `commercialBreak` itself), so the shell keeps no timer or counter.
// The shell asks once per level won; a loss never asks.

export interface InterstitialRules {
  /** No ad while the level just won is this one or lower. */
  afterLevel: number
}

declare global {
  interface Window {
    /** Replaces `gameConfig.interstitial` in development; the e2e tests set it before the page loads. */
    __gameTestInterstitial?: InterstitialRules
  }
}

/** Whether the shell may request an ad after `level` was won. */
export function allowsInterstitial(rules: InterstitialRules, level: number): boolean {
  return level > rules.afterLevel
}
