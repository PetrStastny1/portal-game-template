// Title screen: the game's name, Play (the first level without a win), the level select and the settings.

import type { Translate } from '../i18n/contract.ts'
import { actionButton } from './dialog.ts'
import { icon } from './icons.ts'
import { keyboardInUse } from './inputMode.ts'

export interface TitleOptions {
  name: string
  text: Translate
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

  const sheet = document.createElement('div')
  sheet.className = 'sheet title-sheet'

  const coins = document.createElement('p')
  coins.className = 'capsule coins'
  const coinsCount = document.createElement('span')
  coins.append(icon('coins'), coinsCount)

  const settings = document.createElement('button')
  settings.type = 'button'
  settings.className = 'icon-button settings'
  settings.append(icon('settings'))
  settings.addEventListener('click', () => options.onSettings())

  const name = document.createElement('h1')
  name.id = 'title-name'
  name.className = 'title-name'
  name.textContent = options.name

  const play = actionButton('', () => options.onPlay(), true)
  const levels = actionButton('', () => options.onLevels())

  const notice = document.createElement('p')
  notice.className = 'notice'

  sheet.append(coins, settings, name, play, levels, notice)
  element.append(sheet)

  function render(): void {
    settings.setAttribute('aria-label', text('settings'))
    coinsCount.textContent = String(state.coins)
    coins.setAttribute('aria-label', text('coins', { coins: state.coins }))
    play.textContent = text('play')
    levels.textContent = text('levels')
    notice.textContent = text('progressUnavailable')
    notice.hidden = state.persistent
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
    },
    hide() {
      element.hidden = true
    },
    render,
  }
}
