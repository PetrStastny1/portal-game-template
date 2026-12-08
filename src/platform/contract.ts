// Contract between the game and the portal adapters. The rest of the game talks only to `Platform`; portal SDK calls
// stay inside src/platform. Described in docs/plan/API.md, "Platforma". Owned by WP1.

export type PlatformId = 'local' | 'crazygames' | 'poki'

export type AdKind = 'interstitial' | 'rewarded'

/**
 * `completed`: the ad ran to its end; the only outcome that grants a rewarded prize. `cancelled`: the player closed it
 * early. `unavailable`: no ad was shown (not supported here, no fill, cooldown, ad blocker). `error`: the SDK failed.
 */
export type AdOutcome = 'completed' | 'cancelled' | 'unavailable' | 'error'

/** Levels are numbered from 1 in campaign order. */
type LevelEvent = { level: number }

/** Measurement events without personal data. Adapters forward what their portal can measure and drop the rest. */
export type GameEvent =
  | (LevelEvent & { type: 'level_start' | 'level_restart' | 'level_exit' | 'level_fail' })
  | (LevelEvent & { type: 'level_win'; stars: number; durationMs: number })
  | { type: 'ad_request'; kind: AdKind }
  | { type: 'ad_outcome'; kind: AdKind; outcome: AdOutcome }

/**
 * Synchronous key-value storage with the shape of `localStorage`, which is also the shape of the CrazyGames
 * `SDK.data` module. Every method may throw when the storage is blocked or full.
 */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface Platform {
  readonly id: PlatformId

  /** The game started loading its first screen. */
  loadingStart(): void
  /** The first screen is usable. Portals expect gameplay events only after this. */
  loadingStop(): void

  /**
   * The player is actively playing a level. Stop on pause, menus, result windows, a hidden tab and before any ad.
   * Repeated calls without the opposite one in between are merged; while an ad request is open the adapter keeps
   * gameplay stopped and sends the state the game asked for last once the ad is over.
   */
  gameplayStart(): void
  gameplayStop(): void

  /**
   * Whether this build and session offer the kind at all, known before the first request. False for both kinds on
   * the local build and on CrazyGames Basic Launch; the game then hides every rewarded button. A true value does not
   * promise that an ad fills.
   */
  supportsAd(kind: AdKind): boolean
  /**
   * Requests an ad and resolves exactly once, also when the SDK never answers (the adapter's time limit ends it with
   * `error`). The caller mutes audio and locks input from the call until it resolves.
   */
  requestAd(kind: AdKind): Promise<AdOutcome>

  /**
   * Calls `listener` at once with the portal's current mute request and again on every change; the portal mute wins
   * over the player's sound settings. Platforms without one call it once with `false`. Returns an unsubscribe.
   */
  watchPortalMute(listener: (muted: boolean) => void): () => void

  record(event: GameEvent): void
  /**
   * Whole-game completion as an integer percentage, 0–100, rounded down; 100 only when every level is completed.
   * Sent when it changes; portals without such a report ignore it.
   */
  reportProgress(percentage: number): void

  /**
   * The player's language as a BCP 47 tag, when the portal reports one (CrazyGames `user.systemInfo.locale`, Poki
   * `getLanguage()`); absent on the local build. The shell prefers it over the browser's languages.
   */
  readonly language?: string

  /**
   * The portal's own save storage when it keeps the profile instead of `localStorage` (CrazyGames `SDK.data` once
   * Progress Save is enabled for the game). Absent elsewhere and when the module is disabled.
   */
  readonly store?: KeyValueStore
}

/** The SDK has this long from inserting its script to a working adapter; then the game starts on the local one. */
export const sdkStartupBudgetMs = 1_800

declare global {
  interface Window {
    /**
     * Development builds only: an e2e test sets this before the page loads to drive ads, mute and events itself.
     * Production builds never read it, and the release check fails a build that contains the name.
     */
    __gameTestPlatform?: Platform
  }
}
