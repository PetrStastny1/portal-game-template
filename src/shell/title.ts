// Title screen: the game's scene (if the game draws one), its name, a big Play (the first level without a win), the
// level select and the settings as icon buttons.

import type { TitleScene, Viewport } from '../game/contract.ts'
import type { Translate } from '../i18n/contract.ts'
import { actionButton } from './dialog.ts'
import { icon } from './icons.ts'
import { keyboardInUse } from './inputMode.ts'

export interface TitleOptions {
  name: string
  text: Translate
  /** The game's scene behind the title; absent means the backdrop pictures alone. */
  createScene?(host: HTMLElement): TitleScene
  onPlay(): void
  onLevels(): void
  onSettings(): void
}

export interface TitleState {
  coins: number
  /** False when progress cannot be saved; the screen says so. */
  persistent: boolean
}

export interface Title {
  readonly element: HTMLElement
  show(state: TitleState): void
  /** New coins or save state while the screen stays. */
  update(state: TitleState): void
  hide(): void
  /** Draws the texts again after a language change. */
  render(): void
}

export function createTitle(options: TitleOptions): Title {
  const { text } = options
  let state: TitleState = { coins: 0, persistent: true }

  const element = document.createElement('section')
  element.className = 'screen title-screen'
  element.hidden = true
  element.setAttribute('aria-labelledby', 'title-name')

  const sceneHost = document.createElement('div')
  sceneHost.className = 'title-scene'
  sceneHost.setAttribute('aria-hidden', 'true')
  let scene: TitleScene | undefined

  const sheet = document.createElement('div')
  sheet.className = 'sheet title-sheet'

  const coins = document.createElement('p')
  coins.className = 'capsule coins'
  const coinsCount = document.createElement('span')
  coins.append(icon('coins'), coinsCount)

  const settings = document.createElement('button')
  settings.type = 'button'
  settings.className = 'icon-button floating settings'
  settings.append(icon('settings'))
  settings.addEventListener('click', () => options.onSettings())

  const name = document.createElement('h1')
  name.id = 'title-name'
  name.className = 'title-name'
  name.textContent = options.name

  const play = actionButton('', () => options.onPlay(), true, 'play')
  play.classList.add('play')
  const levels = document.createElement('button')
  levels.type = 'button'
  levels.className = 'icon-button floating levels'
  levels.append(icon('levels'))
  levels.addEventListener('click', () => options.onLevels())

  const notice = document.createElement('p')
  notice.className = 'notice'

  sheet.append(coins, settings, name, play, levels, notice)
  element.append(sceneHost, sheet)

  function render(): void {
    settings.setAttribute('aria-label', text('settings'))
    coinsCount.textContent = String(state.coins)
    coins.setAttribute('aria-label', text('coins', { coins: state.coins }))
    play.replaceChildren(icon('play'), text('play'))
    levels.setAttribute('aria-label', text('levels'))
    notice.textContent = text('progressUnavailable')
    notice.hidden = state.persistent
  }

  /** The scene is created on the first show, when the screen has its size. */
  function showScene(): void {
    if (!options.createScene) return
    if (!scene) {
      scene = options.createScene(sceneHost)
      const fit = () => {
        const { width, height } = sceneHost.getBoundingClientRect()
        // Hidden screen: the box is empty, and the scene is paused.
        if (width === 0 || height === 0) return
        const viewport: Viewport = { width, height, pixelRatio: devicePixelRatio }
        scene?.resize(viewport)
      }
      fit()
      new ResizeObserver(fit).observe(sceneHost)
    }
    scene.resume()
  }

  return {
    element,
    update(next) {
      state = next
      render()
    },
    show(next) {
      state = next
      render()
      element.hidden = false
      if (keyboardInUse()) play.focus()
      // Last, so an error thrown by the game's scene leaves the title screen shown and usable.
      showScene()
    },
    hide() {
      element.hidden = true
      scene?.pause()
    },
    render,
  }
}
