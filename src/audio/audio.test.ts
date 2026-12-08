import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { createAudio, musicFiles } from './index.ts'

// Web Audio and media elements are browser APIs, so the test replaces them with recorders.
class FakeParam {
  value = 1
  setValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime(target: number) {
    this.value = target
  }
}

class FakeNode {
  readonly gain = new FakeParam()
  readonly frequency = new FakeParam()
  type = ''
  buffer: unknown = null
  onended: (() => void) | null = null
  started = 0
  connect(target: unknown) {
    return target
  }
  disconnect() {}
  start() {
    this.started++
  }
  stop() {}
}

let contexts: FakeContext[] = []
let elements: FakeAudio[] = []
let playRejection: string | undefined

class FakeContext {
  state = 'suspended'
  currentTime = 0
  sampleRate = 8000
  destination = new FakeNode()
  resumed = 0
  gains: FakeNode[] = []
  sources: FakeNode[] = []
  constructor() {
    contexts.push(this)
  }
  resume() {
    this.resumed++
    this.state = 'running'
    return Promise.resolve()
  }
  createGain() {
    const node = new FakeNode()
    this.gains.push(node)
    return node
  }
  createOscillator() {
    const node = new FakeNode()
    this.sources.push(node)
    return node
  }
  createBufferSource() {
    const node = new FakeNode()
    this.sources.push(node)
    return node
  }
  createBiquadFilter() {
    return new FakeNode()
  }
  createBuffer(_channels: number, length: number) {
    const samples = new Float32Array(length)
    return { getChannelData: () => samples }
  }
  createMediaElementSource() {
    return new FakeNode()
  }
}

class FakeAudio {
  paused = true
  loop = false
  preload = ''
  plays = 0
  readonly src: string | undefined
  constructor(src?: string) {
    this.src = src
    if (src !== undefined) elements.push(this)
  }
  canPlayType() {
    return 'probably'
  }
  play() {
    this.plays++
    if (playRejection) return Promise.reject(new DOMException('refused', playRejection))
    this.paused = false
    return Promise.resolve()
  }
  pause() {
    this.paused = true
  }
}

const sounding = () => contexts[0].sources.filter((source) => source.started > 0).length

beforeEach(() => {
  contexts = []
  elements = []
  playRejection = undefined
  Object.assign(musicFiles, { menu: 'menu-loop', gameplay: 'gameplay-loop' })
  Object.assign(globalThis, { AudioContext: FakeContext, Audio: FakeAudio })
})

afterEach(() => {
  for (const track of Object.keys(musicFiles)) Reflect.deleteProperty(musicFiles, track)
  Reflect.deleteProperty(globalThis, 'AudioContext')
  Reflect.deleteProperty(globalThis, 'Audio')
})

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

test('nothing is created and effects are dropped before the first gesture', () => {
  const audio = createAudio('/')
  audio.play('tap')
  audio.playMusic('menu')
  assert.equal(contexts.length, 0)
  assert.equal(elements.length, 0)
})

test('unlock creates the context once and resumes it', () => {
  const audio = createAudio('/')
  audio.unlock()
  audio.unlock()
  assert.equal(contexts.length, 1)
  assert.equal(contexts[0].resumed, 1)
})

test('every effect of the template makes a sound after unlock', () => {
  const audio = createAudio('/')
  audio.unlock()
  for (const effect of ['tap', 'toggle', 'move', 'blocked', 'win', 'star', 'coin'] as const) {
    const before = sounding()
    audio.play(effect)
    assert.ok(sounding() > before, effect)
  }
})

test('effects are silent while the switch is off or a reason mutes, and return after all reasons are gone', () => {
  const audio = createAudio('/')
  audio.unlock()
  audio.setEffectsEnabled(false)
  audio.play('tap')
  assert.equal(sounding(), 0)
  audio.setEffectsEnabled(true)
  audio.setMuted('ad', true)
  audio.setMuted('hidden', true)
  audio.play('tap')
  audio.setMuted('ad', false)
  audio.play('tap')
  assert.equal(sounding(), 0)
  audio.setMuted('hidden', false)
  audio.play('tap')
  assert.equal(sounding(), 1)
})

test('music requested before unlock starts with the unlock', () => {
  const audio = createAudio('/game/')
  audio.playMusic('menu')
  audio.unlock()
  assert.equal(elements.length, 1)
  assert.equal(elements[0].src, '/game/audio/menu-loop.ogg')
  assert.equal(elements[0].loop, true)
  assert.equal(elements[0].paused, false)
})

test('asking for the playing track changes nothing and another track replaces it', async () => {
  const audio = createAudio('/')
  audio.unlock()
  audio.playMusic('menu')
  audio.playMusic('menu')
  assert.equal(elements[0].plays, 1)
  audio.playMusic('gameplay')
  assert.equal(elements.length, 2)
  await wait(300)
  assert.equal(elements[0].paused, true)
  assert.equal(elements[1].paused, false)
  audio.playMusic(null)
  await wait(300)
  assert.equal(elements[1].paused, true)
})

test('a mute reason pauses the music after its fade and the end of all reasons resumes it', async () => {
  const audio = createAudio('/')
  audio.unlock()
  audio.playMusic('gameplay')
  audio.setMuted('ad', true)
  audio.setMuted('portal', true)
  await wait(300)
  assert.equal(elements[0].paused, true)
  audio.setMuted('ad', false)
  assert.equal(elements[0].paused, true)
  audio.setMuted('portal', false)
  assert.equal(elements[0].paused, false)
})

test('the music switch is independent of the effects switch', async () => {
  const audio = createAudio('/')
  audio.unlock()
  audio.playMusic('menu')
  audio.setMusicEnabled(false)
  audio.play('tap')
  assert.equal(sounding(), 1)
  await wait(300)
  assert.equal(elements[0].paused, true)
  audio.setMusicEnabled(true)
  assert.equal(elements[0].paused, false)
})

test('a missing music file leaves the track silent without errors and is not retried', () => {
  playRejection = 'NotSupportedError'
  const audio = createAudio('/')
  audio.unlock()
  audio.playMusic('menu')
  return wait(10).then(() => {
    audio.unlock()
    assert.equal(elements[0].plays, 1)
  })
})

test('a refusal outside a gesture is retried by the next unlock', async () => {
  playRejection = 'NotAllowedError'
  const audio = createAudio('/')
  audio.unlock()
  audio.playMusic('menu')
  await wait(10)
  playRejection = undefined
  audio.unlock()
  assert.equal(elements[0].paused, false)
})

test('a track without a registered file creates no element and stays silent', () => {
  Reflect.deleteProperty(musicFiles, 'menu')
  const audio = createAudio('/')
  audio.unlock()
  audio.playMusic('menu')
  assert.equal(elements.length, 0)
  audio.playMusic('gameplay')
  assert.equal(elements.length, 1)
  assert.equal(elements[0].paused, false)
})
