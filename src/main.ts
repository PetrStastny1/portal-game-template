// Start-up: platform → save → language → frame and backdrop → game, then the first screen. A fresh profile goes
// straight into its first level; a returning player starts on the level select.

import { gameConfig } from './config.ts'
import type { GameServices } from './game/contract.ts'
import { game } from './game/index.ts'
import { chooseLanguage, createI18n } from './i18n/index.ts'
import { createPlatform } from './platform/index.ts'
import type { LocalDate } from './save/contract.ts'
import { createSave } from './save/index.ts'
import { createBackdrop } from './shell/backdrop.ts'
import { createLevelSelect, nextLevel } from './shell/levelSelect.ts'
import './styles/tokens.css'
import './styles/frame.css'
import './styles/shell.css'

const app = document.querySelector<HTMLElement>('#app')
if (!app) throw new Error('Missing #app mount')

function localToday(): LocalDate {
  if (import.meta.env.DEV && window.__gameTestToday) return window.__gameTestToday
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

const levelCount = (import.meta.env.DEV && window.__gameTestLevelCount) || game.levelCount

const platform = await createPlatform()
platform.loadingStart()
const save = createSave({
  portalStore: platform.store,
  codec: game.storage,
  betterScore: game.betterScore,
  levelCount,
  today: localToday(),
})
const i18n = createI18n(chooseLanguage(save.profile.settings.language, navigator.languages))
const text = i18n.translate
document.documentElement.lang = i18n.language
document.title = gameConfig.name

const frame = document.createElement('section')
frame.className = 'frame'
frame.setAttribute('aria-label', text('gameArea'))
const host = document.createElement('div')
host.className = 'game-host'
frame.append(host)

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const services: GameServices<typeof save.profile.game> = {
  sound: { play: () => undefined },
  haptics: { pulse: () => undefined },
  language: () => i18n.language,
  text,
  prefersReducedMotion: () => reducedMotion.matches,
  storage: {
    read: () => save.profile.game,
    write: (data) => save.setGameData(data),
  },
  gameplayStart: () => undefined,
  gameplayStop: () => undefined,
  requestPause: () => undefined,
  reportOutcome: () => undefined,
}

let currentLevel: number | undefined

async function openLevel(level: number): Promise<void> {
  levelSelect.hide()
  delete frame.dataset.covered
  currentLevel = undefined
  await instance.startLevel(level)
  currentLevel = level
}

function showLevelSelect(): void {
  frame.dataset.covered = ''
  levelSelect.show(save.profile)
}

const levelSelect = createLevelSelect({
  levelCount,
  levelsPerWorld: gameConfig.levelsPerWorld,
  text,
  onSelect: (level) => void openLevel(level),
  // The title screen comes with the rest of the shell; until then Back returns to the game.
  onBack: () => void openLevel(currentLevel ?? nextLevel(save.profile)),
})

app.append(createBackdrop(), frame, levelSelect.element)

const instance = game.create(host, services)
const fit = () => instance.resize({ width: host.clientWidth, height: host.clientHeight, pixelRatio: devicePixelRatio })
fit()
new ResizeObserver(fit).observe(host)

if (save.fresh) await openLevel(nextLevel(save.profile))
else showLevelSelect()
platform.loadingStop()

if (import.meta.env.DEV) {
  window.__gameTestControl = {
    async openLevel(level) {
      if (!Number.isInteger(level) || level < 1 || level > game.levelCount) {
        throw new RangeError(`Level ${level} is outside 1–${game.levelCount}`)
      }
      await openLevel(level)
    },
    async playSolution() {
      if (!instance.playSolution) throw new Error('The game has no playSolution')
      if (currentLevel === undefined) throw new Error('No level is open')
      await instance.playSolution()
    },
  }
}
