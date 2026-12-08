import type { Effect } from './contract.ts'

/** What a recipe draws on: the context, the bus it plays into and one second of white noise. */
export interface SoundKit {
  readonly context: AudioContext
  readonly destination: AudioNode
  readonly noise: AudioBuffer
}

export type Recipe = (kit: SoundKit, at: number) => void

interface Tone {
  type?: OscillatorType
  from: number
  to?: number
  duration: number
  attack?: number
  peak?: number
  cutoff?: number
}

function envelope(kit: SoundKit, at: number, attack: number, duration: number, peak: number) {
  const gain = kit.context.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  gain.connect(kit.destination)
  return gain
}

function tone(kit: SoundKit, at: number, { type = 'sine', from, to = from, duration, attack = 0.004, peak = 0.5, cutoff = 4000 }: Tone) {
  const source = kit.context.createOscillator()
  source.type = type
  source.frequency.setValueAtTime(from, at)
  if (to !== from) source.frequency.exponentialRampToValueAtTime(to, at + duration)
  const filter = kit.context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  const gain = envelope(kit, at, attack, duration, peak)
  source.connect(filter).connect(gain)
  source.onended = () => gain.disconnect()
  source.start(at)
  source.stop(at + duration + 0.02)
}

function hiss(kit: SoundKit, at: number, { duration, peak, cutoff }: { duration: number; peak: number; cutoff: number }) {
  const source = kit.context.createBufferSource()
  source.buffer = kit.noise
  const filter = kit.context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  const gain = envelope(kit, at, 0.003, duration, peak)
  source.connect(filter).connect(gain)
  source.onended = () => gain.disconnect()
  source.start(at)
  source.stop(at + duration + 0.02)
}

/**
 * The template's neutral set. A game adds its own effect names to `Effect` in the contract and a recipe for each here
 * (the compiler asks for every name), or keeps the set as it is.
 */
export const effectRecipes: Record<Effect, Recipe> = {
  tap: (kit, at) => tone(kit, at, { from: 880, to: 660, duration: 0.07, peak: 0.35 }),
  toggle: (kit, at) => {
    tone(kit, at, { type: 'triangle', from: 520, duration: 0.06, peak: 0.35 })
    tone(kit, at + 0.06, { type: 'triangle', from: 780, duration: 0.08, peak: 0.35 })
  },
  move: (kit, at) => {
    tone(kit, at, { from: 240, to: 140, duration: 0.12, peak: 0.4, cutoff: 1200 })
    hiss(kit, at, { duration: 0.08, peak: 0.12, cutoff: 1500 })
  },
  blocked: (kit, at) => tone(kit, at, { type: 'square', from: 170, to: 110, duration: 0.2, peak: 0.25, cutoff: 700 }),
  win: (kit, at) => {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      tone(kit, at + index * 0.1, { type: 'triangle', from: frequency, duration: index === 3 ? 0.5 : 0.18, peak: 0.4 })
    })
  },
  star: (kit, at) => {
    tone(kit, at, { from: 1318.5, duration: 0.35, peak: 0.3 })
    tone(kit, at + 0.09, { from: 1760, duration: 0.45, peak: 0.25 })
  },
  coin: (kit, at) => {
    tone(kit, at, { type: 'square', from: 987.77, duration: 0.07, peak: 0.2, cutoff: 3000 })
    tone(kit, at + 0.07, { type: 'square', from: 1318.5, duration: 0.25, peak: 0.2, cutoff: 3000 })
  },
}
