import type { HapticPattern, Haptics } from './contract.ts'

/** Vibration lengths and pauses in milliseconds. */
export const hapticPatterns: Record<HapticPattern, number[]> = {
  tap: [10],
  success: [15, 40, 25],
  failure: [50, 40, 50],
}

interface Device {
  vibrate?: (pattern: number[]) => boolean
  maxTouchPoints: number
}

export function createHaptics(device: Device = navigator): Haptics {
  const supported = typeof device.vibrate === 'function' && device.maxTouchPoints > 0
  let enabled = true
  return {
    supported,
    setEnabled(next) {
      enabled = next
    },
    pulse(pattern) {
      if (supported && enabled) device.vibrate?.(hapticPatterns[pattern])
    },
  }
}
