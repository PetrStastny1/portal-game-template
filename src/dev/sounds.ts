// Development-only sound board, served by the dev server at /sounds.html and never built: Vite builds index.html only.
// It plays every effect, music loop and vibration pattern of the template through the same services the game uses.

import { effectRecipes } from '../audio/effects.ts'
import type { MuteReason } from '../audio/contract.ts'
import { createAudio, musicFiles } from '../audio/index.ts'
import { gameConfig } from '../config.ts'
import { createHaptics, hapticPatterns } from '../haptics/index.ts'

const page = document.querySelector<HTMLElement>('#sounds')
if (!page) throw new Error('Missing #sounds mount')
document.title = `${gameConfig.name} – sound board`
const heading = document.createElement('h1')
heading.textContent = document.title
page.append(heading)

const audio = createAudio(import.meta.env.BASE_URL)
const haptics = createHaptics()

function section(title: string) {
  const element = document.createElement('section')
  const sectionHeading = document.createElement('h2')
  sectionHeading.textContent = title
  element.append(sectionHeading)
  page?.append(element)
  return element
}

function button(label: string, onClick: () => void, disabled = false) {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = label
  element.disabled = disabled
  // Every press unlocks audio, as the game does on its first input.
  element.addEventListener('click', () => {
    audio.unlock()
    onClick()
  })
  return element
}

function checkbox(label: string, checked: boolean, onChange: (checked: boolean) => void) {
  const element = document.createElement('label')
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.checked = checked
  input.addEventListener('change', () => onChange(input.checked))
  element.append(input, ` ${label} `)
  return element
}

section('Effects').append(
  ...(Object.keys(effectRecipes) as (keyof typeof effectRecipes)[]).map((effect) => button(effect, () => audio.play(effect))),
)

const music = section('Music')
music.append(...(Object.keys(musicFiles) as (keyof typeof musicFiles)[]).map((track) => button(track, () => audio.playMusic(track))))
music.append(button('stop', () => audio.playMusic(null)))
const missing = document.createElement('p')
missing.textContent = `Loops are read from public/audio/<name>.ogg or .m4a and registered in musicFiles (src/audio/index.ts); the template registers none, so ${Object.keys(musicFiles).length === 0 ? 'no track is available' : 'only the registered tracks play'}.`
music.append(missing)

const switches = section('Switches')
switches.append(
  checkbox('music', true, (enabled) => audio.setMusicEnabled(enabled)),
  checkbox('effects', true, (enabled) => audio.setEffectsEnabled(enabled)),
  ...(['ad', 'hidden', 'portal'] satisfies MuteReason[]).map((reason) =>
    checkbox(`mute: ${reason}`, false, (muted) => audio.setMuted(reason, muted)),
  ),
)

const vibration = section('Vibration')
vibration.append(
  ...(Object.keys(hapticPatterns) as (keyof typeof hapticPatterns)[]).map((pattern) =>
    button(pattern, () => haptics.pulse(pattern), !haptics.supported),
  ),
)
if (!haptics.supported) {
  const unsupported = document.createElement('p')
  unsupported.textContent = 'This device has no vibration motor or touch screen, so the template hides the switch and never vibrates.'
  vibration.append(unsupported)
}
