import type { AudioService, Effect, MusicTrack } from './contract.ts'
import { effectRecipes, type SoundKit } from './effects.ts'
import { createMuting } from './muting.ts'

/**
 * File names of the music loops in `public/audio/` (without the extension). The template ships no music, so the map is
 * empty and every track stays silent without a request. A game adds its tracks here together with the files.
 */
export const musicFiles: Partial<Record<MusicTrack, string>> = {}

const musicLevel = 0.5
const effectsLevel = 0.7
// Gains move toward their target with this time constant, so muting never cuts a waveform and clicks.
const fade = 0.03
// A loop is paused once its fade has run out.
const fadeOutMilliseconds = 250

interface Player {
  readonly element: HTMLAudioElement
  readonly gain: GainNode
  pauseTimer: ReturnType<typeof setTimeout> | undefined
  /** The file is missing or unplayable; music is optional, so the track stays silent. */
  unavailable: boolean
}

interface Graph {
  readonly context: AudioContext
  readonly music: GainNode
  readonly effects: GainNode
  readonly kit: SoundKit
  readonly players: Partial<Record<MusicTrack, Player>>
}

export function createAudio(musicBaseUrl: string): AudioService {
  const muting = createMuting()
  let graph: Graph | undefined
  let wantedTrack: MusicTrack | null = null

  function createGraph(): Graph {
    const context = new AudioContext()
    const music = context.createGain()
    const effects = context.createGain()
    music.gain.value = muting.musicAudible ? musicLevel : 0
    effects.gain.value = muting.effectsAudible ? effectsLevel : 0
    music.connect(context.destination)
    effects.connect(context.destination)
    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
    return { context, music, effects, kit: { context, destination: effects, noise }, players: {} }
  }

  let extension: 'ogg' | 'm4a' | undefined

  // The element is made on the first play: some engines fetch the file as soon as it exists.
  function player(current: Graph, track: MusicTrack): Player | undefined {
    const file = musicFiles[track]
    if (file === undefined) return undefined
    const existing = current.players[track]
    if (existing) return existing
    extension ??= new Audio().canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a'
    const element = new Audio(`${musicBaseUrl}audio/${file}.${extension}`)
    element.loop = true
    element.preload = 'none'
    // A gain node mutes the element on iOS, which ignores `element.volume`.
    const gain = current.context.createGain()
    gain.gain.value = 0
    current.context.createMediaElementSource(element).connect(gain).connect(current.music)
    const created: Player = { element, gain, pauseTimer: undefined, unavailable: false }
    current.players[track] = created
    return created
  }

  function startPlayer(entry: Player, now: number) {
    clearTimeout(entry.pauseTimer)
    entry.gain.gain.setTargetAtTime(1, now, fade)
    if (!entry.element.paused || entry.unavailable) return
    entry.element.play().catch((error: unknown) => {
      if (!(error instanceof DOMException)) throw error
      // Without a fresh gesture the browser refuses; the next unlock() tries again. A pause that lands before the
      // start aborts the request, which is the intended outcome.
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') return
      if (error.name === 'NotSupportedError') entry.unavailable = true
      else throw error
    })
  }

  function stopPlayer(entry: Player, now: number) {
    entry.gain.gain.setTargetAtTime(0, now, fade)
    clearTimeout(entry.pauseTimer)
    entry.pauseTimer = setTimeout(() => entry.element.pause(), fadeOutMilliseconds)
  }

  function syncMusic() {
    if (!graph) return
    const now = graph.context.currentTime
    graph.music.gain.setTargetAtTime(muting.musicAudible ? musicLevel : 0, now, fade)
    graph.effects.gain.setTargetAtTime(muting.effectsAudible ? effectsLevel : 0, now, fade)
    for (const [track, entry] of Object.entries(graph.players)) {
      if (track !== wantedTrack) stopPlayer(entry, now)
    }
    if (wantedTrack === null) return
    const entry = player(graph, wantedTrack)
    if (!entry) return
    if (muting.musicAudible) startPlayer(entry, now)
    else stopPlayer(entry, now)
  }

  return {
    unlock() {
      graph ??= createGraph()
      if (graph.context.state !== 'running') {
        graph.context.resume().catch((error: unknown) => {
          // Outside a gesture the browser may refuse; the next unlock() resumes it.
          if (!(error instanceof DOMException) || error.name !== 'NotAllowedError') throw error
        })
      }
      syncMusic()
    },
    setMusicEnabled(enabled) {
      muting.setMusicEnabled(enabled)
      syncMusic()
    },
    setEffectsEnabled(enabled) {
      muting.setEffectsEnabled(enabled)
      syncMusic()
    },
    setMuted(reason, muted) {
      muting.setMuted(reason, muted)
      syncMusic()
    },
    play(effect: Effect) {
      if (!graph || !muting.effectsAudible) return
      effectRecipes[effect](graph.kit, graph.context.currentTime)
    },
    playMusic(track) {
      if (track === wantedTrack) return
      wantedTrack = track
      syncMusic()
    },
  }
}
