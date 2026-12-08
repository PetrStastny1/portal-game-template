// Identity of the game built from this template. A new game changes these values first; vite.config.ts reads them
// too, so keep this file free of browser and Vite APIs.

export const gameConfig = {
  /** Prefix of every storage key (`<id>.profile`). Never change it after release: saved progress would be lost. */
  id: 'portal-game-template',
  /** The game's name, the same in every language. */
  name: 'Portal Game Template',
  /** Supported languages; the first one is the fallback when the browser asks for none of them. */
  languages: ['en', 'cs'],
  /** Levels per world on the level select screen. */
  levelsPerWorld: 20,
  /**
   * Where the shell may request a full-screen ad between levels (Full Launch and Poki only; the portal still decides
   * whether and how often one is shown, so the template has no ad timer of its own). Never after a loss.
   */
  interstitial: {
    /** No ad while the level just won is this one or lower. */
    afterLevel: 5,
  },
  /**
   * Build files (relative to the build folder, e.g. `assets/three-a1b2.js`) that may mention the Fullscreen API
   * because a bundled library contains it while the game never calls it. `release:check` rejects it everywhere else.
   */
  fullscreenAllowedFiles: [] as string[],
  /** Path the GitHub Pages build is served from: `/<repository name>/`. */
  pagesBase: '/portal-game-template/',
} as const

export type Language = (typeof gameConfig.languages)[number]
