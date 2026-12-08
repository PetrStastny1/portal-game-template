// Start-up and the shell around the game: platform → save → language → audio and haptics → screens → game. A fresh
// profile goes straight into its first level; a returning player starts on the title screen, on a later day than the
// first visit with the daily reward window.

import type { AdKind, AdOutcome } from './platform/contract.ts'
import { createAudio } from './audio/index.ts'
import { gameConfig } from './config.ts'
import type { GameInstance, GameServices, LevelOutcome } from './game/contract.ts'
import { game } from './game/index.ts'
import { createHaptics } from './haptics/index.ts'
import type { Language } from './i18n/contract.ts'
import { chooseLanguage, createI18n } from './i18n/index.ts'
import { createPlatform } from './platform/index.ts'
import type { LocalDate } from './save/contract.ts'
import { createSave } from './save/index.ts'
import { createBackdrop } from './shell/backdrop.ts'
import { dailyWindow } from './shell/daily.ts'
import { actionButton, createModal, type WindowContent } from './shell/dialog.ts'
import { createGameplay } from './shell/gameplay.ts'
import { icon } from './shell/icons.ts'
import { allowsInterstitial } from './shell/interstitial.ts'
import { createLevelSelect, nextLevel } from './shell/levelSelect.ts'
import { resultWindow } from './shell/result.ts'
import { settingsWindow } from './shell/settings.ts'
import { createTitle } from './shell/title.ts'
import './styles/tokens.css'
import './styles/frame.css'
import './styles/shell.css'

/** Coins for every star a level gains over its best result, so replaying for more stars pays and farming does not. */
const coinsPerNewStar = 5
/** The game shows its own win or loss for this long before the result window covers it. */
const resultDelayMs = 600

const mount = document.querySelector<HTMLElement>('#app')
if (!mount) throw new Error('Missing #app mount')
const app: HTMLElement = mount

function localToday(): LocalDate {
  if (import.meta.env.DEV && window.__gameTestToday) return window.__gameTestToday
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

const today = localToday()
const levelCount = (import.meta.env.DEV && window.__gameTestLevelCount) || game.levelCount

const platform = await createPlatform()
platform.loadingStart()
const save = createSave({
  portalStore: platform.store,
  codec: game.storage,
  betterScore: game.betterScore,
  levelCount,
  today,
})
// Blocked storage (Safari private mode, cookies off, a portal iframe) is not an error the game can fix: it runs from
// memory, the title screen tells the player progress may be lost, and the cause is reported once for monitoring.
let storageWarned = false
function warnIfUnsaved(): void {
  if (save.persistent || storageWarned) return
  storageWarned = true
  console.warn('Progress cannot be saved: the storage is blocked or full, the game keeps it in memory only.')
}
warnIfUnsaved()
const i18n = createI18n(chooseLanguage(save.profile.settings.language, platform.language ? [platform.language, ...navigator.languages] : navigator.languages))
const text = i18n.translate
document.documentElement.lang = i18n.language
document.title = gameConfig.name

const audio = createAudio(import.meta.env.BASE_URL)
const haptics = createHaptics()
audio.setMusicEnabled(save.profile.settings.music)
audio.setEffectsEnabled(save.profile.settings.effects)
haptics.setEnabled(save.profile.settings.vibration)
platform.watchPortalMute((muted) => audio.setMuted('portal', muted))

let instance: GameInstance | undefined
const gameplay = createGameplay(
  {
    portal: (running) => (running ? platform.gameplayStart() : platform.gameplayStop()),
    freeze: (frozen) => (frozen ? instance?.pause() : instance?.resume()),
  },
  () => performance.now(),
  ['loading', 'menu'],
)

type Screen = 'title' | 'levels' | 'level'
let screen: Screen = 'title'
/** The level in the frame, set once `startLevel` resolved. */
let currentLevel: number | undefined
/** The level runs and has not reported its outcome yet. */
let attemptOpen = false
/** Counts started attempts, so a late result or level start belongs to the attempt that asked for it. */
let attemptId = 0
let loading = true
let dailyAdFailed = false

const interstitialRules = (import.meta.env.DEV && window.__gameTestInterstitial) || gameConfig.interstitial

const frame = document.createElement('section')
frame.className = 'frame'
frame.dataset.covered = ''
let host = document.createElement('div')
host.className = 'game-host'
const pauseButton = document.createElement('button')
pauseButton.type = 'button'
pauseButton.className = 'icon-button floating hud-pause'
pauseButton.hidden = true
pauseButton.append(icon('pause'))
pauseButton.addEventListener('click', () => openPause())
const skipTutorialButton = document.createElement('button')
skipTutorialButton.type = 'button'
skipTutorialButton.className = 'icon-button floating hud-skip'
skipTutorialButton.hidden = true
skipTutorialButton.append(icon('skip'))
let skipTutorial: (() => void) | undefined
skipTutorialButton.addEventListener('click', () => {
  const skip = skipTutorial
  withdrawSkip()
  skip?.()
})
frame.append(host, pauseButton, skipTutorialButton)

function withdrawSkip(): void {
  skipTutorial = undefined
  skipTutorialButton.hidden = true
}

const createTitleScene = game.createTitleScene?.bind(game)
const title = createTitle({
  name: gameConfig.name,
  text,
  createScene: createTitleScene && ((sceneHost) => createTitleScene(sceneHost, services)),
  onPlay: () => void openLevel(nextLevel(save.profile)),
  onLevels: () => showLevelSelect(),
  onSettings: () => openSettings(closeWindow),
})

const levelSelect = createLevelSelect({
  levelCount,
  levelsPerWorld: gameConfig.levelsPerWorld,
  text,
  onSelect: (level) => void openLevel(level),
  onBack: () => showTitle(),
})

const modal = createModal({
  closeLabel: () => text('close'),
  background: () => [frame, title.element, levelSelect.element],
})

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const services: GameServices<typeof save.profile.game> = {
  sound: { play: (effect) => audio.play(effect) },
  haptics: { pulse: (pattern) => haptics.pulse(pattern) },
  language: () => i18n.language,
  text,
  prefersReducedMotion: () => reducedMotion.matches,
  storage: {
    read: () => save.profile.game,
    write: (data) => save.setGameData(data),
  },
  gameplayStart: () => gameplay.gameWants(true),
  gameplayStop: () => gameplay.gameWants(false),
  requestPause: () => openPause(),
  tutorial: {
    offerSkip(onSkip) {
      skipTutorial = onSkip
      skipTutorialButton.hidden = false
      return () => {
        if (skipTutorial === onSkip) withdrawSkip()
      }
    },
  },
  reportOutcome: (outcome) => finishAttempt(outcome),
}

function finishLoading(): void {
  if (!loading) return
  loading = false
  platform.loadingStop()
  gameplay.release('loading')
}

/** The open window is the pause menu, so P resumes. */
let pauseShown = false

function openWindow(build: () => WindowContent): void {
  pauseShown = build === pauseWindow
  gameplay.hold('window')
  modal.open(build)
}

function closeWindow(): void {
  pauseShown = false
  modal.close()
  gameplay.release('window')
}

/** Runs a step of starting the game until it succeeds; each failure shows the start error window with Try again. */
async function retrying(step: () => Promise<void> | void): Promise<void> {
  for (;;) {
    try {
      await step()
      return
    } catch (error) {
      // Kept visible to developers and error monitoring; the player gets the window.
      reportError(error)
      finishLoading()
      await new Promise<void>((retry) => {
        const message = document.createElement('p')
        message.className = 'window-text'
        openWindow(() => {
          message.textContent = text('startErrorMessage')
          const again = actionButton(text('retry'), () => {
            closeWindow()
            retry()
          }, true, 'restart')
          return { title: text('startErrorTitle'), body: [message], actions: [again] }
        })
      })
    }
  }
}

let pixelRatioQuery: MediaQueryList | undefined

function createGame(): void {
  // A failed create may leave parts behind; the next try gets an empty host as the contract promises.
  const fresh = document.createElement('div')
  fresh.className = 'game-host'
  host.replaceWith(fresh)
  host = fresh
  const created = game.create(fresh, services)
  instance = created
  let size = fresh.getBoundingClientRect()
  const fit = () => created.resize({ width: size.width, height: size.height, pixelRatio: devicePixelRatio })
  fit()
  new ResizeObserver(([entry]) => {
    size = entry.contentRect
    fit()
  }).observe(fresh)
  // Moving the window to a screen with another pixel density or zooming changes devicePixelRatio without a resize.
  // The query is kept referenced so the browser does not collect it with its listener.
  const watchPixelRatio = () => {
    pixelRatioQuery = matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
    pixelRatioQuery.addEventListener(
      'change',
      () => {
        fit()
        watchPixelRatio()
      },
      { once: true },
    )
  }
  watchPixelRatio()
  // The shell holds the game until a level is in front of the player.
  created.pause()
}

function showScreen(next: Screen): void {
  screen = next
  title.hide()
  levelSelect.hide()
  const inLevel = next === 'level'
  frame.toggleAttribute('data-covered', !inLevel)
  pauseButton.hidden = !inLevel
  audio.playMusic(inLevel ? 'gameplay' : 'menu')
}

/** The player leaves the level in the frame; an unfinished attempt counts as abandoned. */
function leaveLevel(): void {
  gameplay.hold('menu')
  withdrawSkip()
  if (attemptOpen && currentLevel !== undefined) platform.record({ type: 'level_exit', level: currentLevel })
  attemptOpen = false
  currentLevel = undefined
}

function showTitle(): void {
  leaveLevel()
  closeWindow()
  showScreen('title')
  title.show({ coins: save.profile.coins, persistent: save.persistent })
}

function showLevelSelect(): void {
  leaveLevel()
  closeWindow()
  showScreen('levels')
  levelSelect.show(save.profile)
}

async function openLevel(level: number): Promise<void> {
  leaveLevel()
  closeWindow()
  showScreen('level')
  const attempt = ++attemptId
  gameplay.newAttempt()
  await retrying(() => instance?.startLevel(level))
  // Another level was opened while this one loaded.
  if (attempt !== attemptId) return
  currentLevel = level
  attemptOpen = true
  platform.record({ type: 'level_start', level })
  gameplay.release('menu')
}

function restartLevel(): void {
  if (currentLevel === undefined) return
  attemptId++
  withdrawSkip()
  platform.record({ type: 'level_restart', level: currentLevel })
  gameplay.newAttempt()
  attemptOpen = true
  instance?.restart()
  closeWindow()
}

function pauseWindow(): WindowContent {
  return {
    title: text('paused'),
    actions: [
      actionButton(text('resume'), closeWindow, true, 'play'),
      actionButton(text('restart'), restartLevel, false, 'restart'),
      actionButton(text('settings'), () => openSettings(() => openWindow(pauseWindow)), false, 'settings'),
      actionButton(text('levels'), showLevelSelect, false, 'levels'),
    ],
    dismiss: closeWindow,
  }
}

/** Pause button, P, Space, Esc, a hidden tab or the game's request. Nothing happens outside a running level. */
function openPause(): void {
  if (screen !== 'level' || !attemptOpen || modal.isOpen || gameplay.isHeld('ad')) return
  openWindow(pauseWindow)
}

function openSettings(back: () => void): void {
  openWindow(() =>
    settingsWindow({
      text,
      settings: save.profile.settings,
      language: i18n.language,
      vibrationSupported: haptics.supported,
      onSwitch(setting, enabled) {
        save.updateSettings({ [setting]: enabled })
        if (setting === 'music') audio.setMusicEnabled(enabled)
        if (setting === 'effects') audio.setEffectsEnabled(enabled)
        if (setting === 'vibration') {
          haptics.setEnabled(enabled)
          haptics.pulse('tap')
        }
      },
      onLanguage: setLanguage,
      onClose: back,
    }),
  )
}

function setLanguage(language: Language): void {
  i18n.setLanguage(language)
  save.updateSettings({ language })
  applyTexts()
  modal.refresh()
  instance?.languageChanged?.()
}

function applyTexts(): void {
  document.documentElement.lang = i18n.language
  frame.setAttribute('aria-label', text('gameArea'))
  pauseButton.setAttribute('aria-label', text('pause'))
  skipTutorialButton.setAttribute('aria-label', text('skipTutorial'))
  title.render()
  levelSelect.render()
}

function finishAttempt(outcome: LevelOutcome): void {
  attemptOpen = false
  withdrawSkip()
  const attempt = attemptId
  const { level } = outcome
  const durationMs = Math.round(gameplay.duration())
  let coinsEarned = 0
  if (outcome.kind === 'won') {
    const previous = save.profile.results[level]
    coinsEarned = Math.max(0, outcome.stars - (previous?.stars ?? 0)) * coinsPerNewStar
    save.recordWin(outcome)
    if (coinsEarned > 0) save.addCoins(coinsEarned)
    platform.record({ type: 'level_win', level, stars: outcome.stars, durationMs })
    if (!previous) {
      // Stored results may hold levels beyond this game's count (the contract allows 1–100).
      const completed = Object.keys(save.profile.results).filter((completedLevel) => Number(completedLevel) <= levelCount).length
      platform.reportProgress(Math.floor((completed / levelCount) * 100))
    }
  } else {
    platform.record({ type: 'level_fail', level })
  }
  warnIfUnsaved()
  setTimeout(() => {
    // The player restarted or left the level meanwhile.
    if (attempt !== attemptId || screen !== 'level') return
    // A pause window that opened in the meantime gives way to the result.
    if (modal.isOpen) closeWindow()
    openWindow(() =>
      resultWindow({
        text,
        outcome,
        record: save.profile.results[level],
        coinsEarned,
        hasNext: outcome.kind === 'won' && level < levelCount,
        onNext: () => void playNext(level + 1),
        onReplay: restartLevel,
        onLevels: showLevelSelect,
      }),
    )
  }, resultDelayMs)
}

/** From the result window to the next level, with an interstitial in between where the platform shows ads and the rules allow one. */
async function playNext(level: number): Promise<void> {
  gameplay.hold('menu')
  closeWindow()
  if (platform.supportsAd('interstitial') && allowsInterstitial(interstitialRules, level - 1)) await showAd('interstitial')
  await openLevel(level)
}

/** The game is frozen, the sound muted and input locked from the request until the ad is over. */
async function showAd(kind: AdKind): Promise<AdOutcome> {
  gameplay.hold('ad')
  audio.setMuted('ad', true)
  app.inert = true
  platform.record({ type: 'ad_request', kind })
  const outcome = await platform.requestAd(kind)
  platform.record({ type: 'ad_outcome', kind, outcome })
  app.inert = false
  audio.setMuted('ad', false)
  gameplay.release('ad')
  return outcome
}

/** Shows the daily reward window from the day after the first visit, while today's reward is unclaimed. */
function offerDaily(): void {
  const { firstVisit } = save.profile
  if (!save.dailyOffer(today).claimable || (firstVisit !== undefined && firstVisit >= today)) return
  openWindow(() =>
    dailyWindow({
      text,
      offer: save.dailyOffer(today),
      rewardedAds: platform.supportsAd('rewarded'),
      adFailed: dailyAdFailed,
      onClaim: (multiplier) => void claimDaily(multiplier),
      onClose: () => void claimDaily(1),
    }),
  )
}

async function claimDaily(multiplier: 1 | 2): Promise<void> {
  if (multiplier === 2 && (await showAd('rewarded')) !== 'completed') {
    dailyAdFailed = true
    modal.refresh()
    return
  }
  if (save.claimDaily(today, multiplier) > 0) audio.play('coin')
  closeWindow()
  title.update({ coins: save.profile.coins, persistent: save.persistent })
}

// Browsers start sound only inside a gesture, and iOS interrupts it again (calls, other apps), so every gesture
// unlocks it once more.
for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend'] as const) {
  document.addEventListener(type, () => audio.unlock(), { capture: true })
}

document.addEventListener('click', (event) => {
  const button = event.target instanceof Element ? event.target.closest('button') : null
  if (!button || button.closest('.game-host')) return
  audio.play(button.getAttribute('role') === 'switch' ? 'toggle' : 'tap')
})

// Pause keys: P and Space, plus Escape. Escape alone is not enough: CrazyGames ends full screen with it, Poki asks for
// Escape or Space. Space leaves a focused control alone, since there it presses the button.
const typingTargets = 'input, select, textarea, [contenteditable]'
const pressableTargets = `${typingTargets}, button, a[href]`
function isPauseKey(event: KeyboardEvent): boolean {
  if (event.key === 'Escape') return true
  // Ctrl/Cmd/Alt combinations belong to the browser (Ctrl+P prints).
  if (event.ctrlKey || event.metaKey || event.altKey) return false
  const target = event.target instanceof Element ? event.target : null
  if (event.code === 'KeyP') return !target?.closest(typingTargets)
  return event.code === 'Space' && !target?.closest(pressableTargets)
}

document.addEventListener('keydown', (event) => {
  if (!isPauseKey(event) || gameplay.isHeld('ad')) return
  // Holding the key would open and close the pause in a loop.
  if (event.repeat) {
    event.preventDefault()
    return
  }
  const escape = event.key === 'Escape'
  if (modal.isOpen) {
    // P closes the pause window like Escape; every other window closes only with Escape.
    if (escape || (pauseShown && event.code === 'KeyP')) modal.dismiss()
    else return
  } else if (screen === 'level') openPause()
  else if (screen === 'levels' && escape) showTitle()
  else return
  event.preventDefault()
})

// No await lies between creating the platform and this point, so applying the current state once catches a tab that
// was hidden from the start or while the platform SDK loaded.
function applyTabVisibility(): void {
  audio.setMuted('hidden', document.hidden)
  if (document.hidden) {
    openPause()
    gameplay.hold('hidden')
  } else {
    gameplay.release('hidden')
  }
}
document.addEventListener('visibilitychange', applyTabVisibility)
applyTabVisibility()

app.append(createBackdrop(), frame, title.element, levelSelect.element, modal.element)
applyTexts()

await retrying(createGame)
if (save.fresh) {
  await openLevel(nextLevel(save.profile))
} else {
  showTitle()
}
finishLoading()
if (!save.fresh) offerDaily()

if (import.meta.env.DEV) {
  window.__gameTestControl = {
    async openLevel(level) {
      if (!Number.isInteger(level) || level < 1 || level > game.levelCount) {
        throw new RangeError(`Level ${level} is outside 1–${game.levelCount}`)
      }
      await openLevel(level)
    },
    async playSolution() {
      if (!instance?.playSolution) throw new Error('The game has no playSolution')
      if (currentLevel === undefined) throw new Error('No level is open')
      await instance.playSolution()
    },
  }
}
