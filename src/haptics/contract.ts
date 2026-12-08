// Contract of vibration. Described in docs/plan/API.md, "Vibrace". Owned by WP1.

export type HapticPattern = 'tap' | 'success' | 'failure'

export interface Haptics {
  /** The device offers `navigator.vibrate`; the settings show the vibration switch only then. */
  readonly supported: boolean
  /** The player's switch from the settings. */
  setEnabled(enabled: boolean): void
  /** Does nothing when unsupported or switched off. */
  pulse(pattern: HapticPattern): void
}
