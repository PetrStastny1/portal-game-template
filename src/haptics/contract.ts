// Contract of vibration. Described in docs/plan/API.md, "Vibrace". Owned by WP1.

export type HapticPattern = 'tap' | 'success' | 'failure'

export interface Haptics {
  /**
   * `navigator.vibrate` exists and the device has a touch screen (`navigator.maxTouchPoints > 0`): desktop browsers
   * offer the function without a motor. The settings show the vibration switch only then.
   */
  readonly supported: boolean
  /** The player's switch from the settings. */
  setEnabled(enabled: boolean): void
  /** Does nothing when unsupported or switched off. */
  pulse(pattern: HapticPattern): void
}
