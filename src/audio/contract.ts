// Contract of sound. Described in docs/plan/API.md, "Zvuk". Owned by WP1.

/**
 * Effects synthesized with Web Audio, so they need no files. The template's own set; a game adds its names here and
 * their sounds to the synthesizer.
 */
export type Effect = 'tap' | 'toggle' | 'move' | 'blocked' | 'win' | 'star' | 'coin'

/** Music loops played from files. */
export type MusicTrack = 'menu' | 'gameplay'

/** Reasons that silence everything, independent of the player's switches. Sound returns when none is left. */
export type MuteReason = 'ad' | 'hidden' | 'portal'

export interface AudioService {
  /**
   * Call from the first pointer or key event: browsers (iOS Safari above all) start audio only inside a user
   * gesture. Sounds requested before it are dropped, the wanted music starts with it.
   */
  unlock(): void
  /** The player's switches from the settings. */
  setMusicEnabled(enabled: boolean): void
  setEffectsEnabled(enabled: boolean): void
  setMuted(reason: MuteReason, muted: boolean): void
  play(effect: Effect): void
  /** `null` stops the music. Asking for the track that already plays changes nothing. */
  playMusic(track: MusicTrack | null): void
}
