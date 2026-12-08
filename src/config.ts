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
   * When the shell may show a full-screen ad between levels (Full Launch and Poki only; the portal still decides whether
   * one is available). Never after a loss. A game changes the numbers here.
   */
  interstitial: {
    /** No ad while the level just won is this one or lower. */
    afterLevel: 5,
    /** At most one ad per this many levels won. */
    everyLevels: 3,
    /** Least time between two ads. */
    minIntervalMs: 180_000,
  },
  /** Path the GitHub Pages build is served from: `/<repository name>/`. */
  pagesBase: '/portal-game-template/',
} as const

export type Language = (typeof gameConfig.languages)[number]
