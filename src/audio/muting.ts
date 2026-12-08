import type { MuteReason } from './contract.ts'

/** What the player switched on and what silences the game right now; sound is heard only when both agree. */
export function createMuting() {
  let musicEnabled = true
  let effectsEnabled = true
  const reasons = new Set<MuteReason>()
  return {
    setMusicEnabled(enabled: boolean) {
      musicEnabled = enabled
    },
    setEffectsEnabled(enabled: boolean) {
      effectsEnabled = enabled
    },
    setMuted(reason: MuteReason, muted: boolean) {
      if (muted) reasons.add(reason)
      else reasons.delete(reason)
    },
    get musicAudible() {
      return musicEnabled && reasons.size === 0
    },
    get effectsAudible() {
      return effectsEnabled && reasons.size === 0
    },
  }
}
