// Start-up skeleton: draws the frame and runs the selected game in it through the game contract. The shell later
// starts platform → save → language → audio → shell → game here; until then the services stay inert and the
// game's data lives in memory.

import { gameConfig } from './config.ts'
import type { GameServices } from './game/contract.ts'
import { game } from './game/index.ts'
import type { Translate } from './i18n/contract.ts'
import en from './i18n/en.json' with { type: 'json' }
import './styles/frame.css'

const app = document.querySelector<HTMLElement>('#app')
if (!app) throw new Error('Missing #app mount')

const translate: Translate = (key, values = {}) =>
  en[key].replaceAll(/\{(\w+)\}/g, (placeholder, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : placeholder))

document.title = gameConfig.name
const frame = document.createElement('section')
frame.className = 'frame'
frame.setAttribute('aria-label', translate('gameArea'))
const host = document.createElement('div')
host.className = 'game-host'
frame.append(host)
app.append(frame)

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let gameData = game.storage.initial()
const services: GameServices<typeof gameData> = {
  sound: { play: () => undefined },
  haptics: { pulse: () => undefined },
  language: () => 'en',
  text: translate,
  prefersReducedMotion: () => reducedMotion.matches,
  storage: {
    read: () => gameData,
    write: (data) => {
      gameData = data
    },
  },
  gameplayStart: () => undefined,
  gameplayStop: () => undefined,
  requestPause: () => undefined,
  reportOutcome: () => undefined,
}

const instance = game.create(host, services)
const fit = () => instance.resize({ width: host.clientWidth, height: host.clientHeight, pixelRatio: devicePixelRatio })
fit()
new ResizeObserver(fit).observe(host)
await instance.startLevel(1)
let currentLevel: number | undefined = 1

if (import.meta.env.DEV) {
  window.__gameTestControl = {
    async openLevel(level) {
      if (!Number.isInteger(level) || level < 1 || level > game.levelCount) {
        throw new RangeError(`Level ${level} is outside 1–${game.levelCount}`)
      }
      currentLevel = undefined
      await instance.startLevel(level)
      currentLevel = level
    },
    async playSolution() {
      if (!instance.playSolution) throw new Error('The game has no playSolution')
      if (currentLevel === undefined) throw new Error('No level is open')
      await instance.playSolution()
    },
  }
}
