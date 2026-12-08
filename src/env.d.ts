interface ImportMetaEnv {
  /** Build target; unset is the local build for GitHub Pages and development. */
  readonly VITE_PLATFORM?: 'local' | 'crazygames' | 'poki'
  /** CrazyGames launch stage: Basic Launch allows no ads, Full Launch allows both kinds. */
  readonly VITE_CRAZYGAMES_LAUNCH?: 'basic' | 'full'
}
