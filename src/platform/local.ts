// The platform of the local build (GitHub Pages, development) and the fallback when a portal SDK cannot start:
// no SDK, no ads, no portal mute and no portal storage.

import type { Platform } from './contract.ts'

export const localPlatform: Platform = {
  id: 'local',
  loadingStart: () => undefined,
  loadingStop: () => undefined,
  gameplayStart: () => undefined,
  gameplayStop: () => undefined,
  supportsAd: () => false,
  requestAd: async () => 'unavailable',
  watchPortalMute(listener) {
    listener(false)
    return () => undefined
  },
  record: () => undefined,
  reportProgress: () => undefined,
}
