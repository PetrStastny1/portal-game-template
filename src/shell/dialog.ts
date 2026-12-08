// The shell's windows (pause, settings, result, daily reward, start error): one modal panel over the screen. Its
// content is built by a function, so a language change can build it again in place.

import { icon, type IconName } from './icons.ts'
import { keyboardInUse } from './inputMode.ts'

export interface WindowContent {
  title: string
  body?: readonly Node[]
  /** Buttons in a column, the main one first. */
  actions?: readonly HTMLButtonElement[]
  /** Closes the window from its close button, Esc or a click outside it. Absent for a window the player has to answer. */
  dismiss?: () => void
}

export interface Modal {
  readonly element: HTMLElement
  readonly isOpen: boolean
  /** Shows the window that `build` describes; replaces an open one. */
  open(build: () => WindowContent): void
  /** Builds the open window again, e.g. after a language change, and keeps the focused control. */
  refresh(): void
  close(): void
  /** Esc: closes a dismissible window. Returns false when the open window has to be answered. */
  dismiss(): boolean
}

/** A text button; the optional icon stands before the label. */
export function actionButton(label: string, run: () => void, primary = false, iconName?: IconName): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = primary ? 'action primary' : 'action'
  if (iconName) button.append(icon(iconName))
  button.append(label)
  button.addEventListener('click', run)
  return button
}

/**
 * The button that offers a reward for watching an ad: the 🎬 icon, so the player knows an ad follows, and the plain
 * secondary look. Poki forbids a green reward button; the template has no green, a game's palette must not add one.
 * Always put the plain "continue" action next to it, at least as large.
 */
export function rewardedActionButton(label: string, run: () => void): HTMLButtonElement {
  const button = actionButton(label, run, false, 'rewarded')
  button.dataset.rewarded = ''
  return button
}

interface ModalOptions {
  closeLabel(): string
  /** Everything the window covers: it turns inert, so focus and clicks stay in the window. */
  background(): readonly HTMLElement[]
}

export function createModal(options: ModalOptions): Modal {
  const element = document.createElement('div')
  element.className = 'screen modal'
  element.hidden = true
  const sheet = document.createElement('section')
  sheet.className = 'sheet window'
  sheet.setAttribute('role', 'dialog')
  sheet.setAttribute('aria-modal', 'true')
  sheet.setAttribute('aria-labelledby', 'window-title')
  sheet.tabIndex = -1
  element.append(sheet)
  // A click on the dimmed area around the window, not inside it; a drag that starts inside
  // the window and ends outside it is not a click outside.
  let pressedOutside = false
  element.addEventListener('pointerdown', (event) => {
    pressedOutside = event.target === element
  })
  element.addEventListener('click', (event) => {
    if (event.target === element && pressedOutside) content?.dismiss?.()
  })

  let build: (() => WindowContent) | undefined
  let content: WindowContent | undefined
  let returnFocus: Element | null = null

  const controls = () => [...sheet.querySelectorAll<HTMLElement>('button, select')]

  function render(): void {
    if (!build) return
    content = build()
    const header = document.createElement('header')
    header.className = 'window-header'
    const title = document.createElement('h2')
    title.id = 'window-title'
    title.className = 'window-title'
    title.textContent = content.title
    header.append(title)
    if (content.dismiss) {
      const close = document.createElement('button')
      close.type = 'button'
      close.className = 'icon-button'
      close.setAttribute('aria-label', options.closeLabel())
      close.append(icon('close'))
      close.addEventListener('click', content.dismiss)
      header.append(close)
    }
    const body = document.createElement('div')
    body.className = 'window-body'
    body.append(...(content.body ?? []))
    const actions = document.createElement('div')
    actions.className = 'window-actions'
    actions.append(...(content.actions ?? []))
    sheet.replaceChildren(header, body, actions)
  }

  function setBackgroundInert(inert: boolean): void {
    for (const covered of options.background()) covered.inert = inert
  }

  return {
    element,
    get isOpen() {
      return !element.hidden
    },
    open(next) {
      if (element.hidden) returnFocus = document.activeElement
      build = next
      render()
      element.hidden = false
      setBackgroundInert(true)
      // Keyboard players land on the main action; otherwise the window itself takes focus, which screen readers
      // announce without a focus ring on a button.
      const [main] = content?.actions ?? []
      if (keyboardInUse()) (main ?? controls()[0] ?? sheet).focus()
      else sheet.focus()
    },
    refresh() {
      const focused = controls().indexOf(document.activeElement as HTMLElement)
      render()
      if (focused >= 0) controls()[focused]?.focus()
      // Focus that left the window (an ad locked the page meanwhile) comes back to it.
      else if (!sheet.contains(document.activeElement)) sheet.focus()
    },
    close() {
      if (element.hidden) return
      element.hidden = true
      build = undefined
      content = undefined
      sheet.replaceChildren()
      setBackgroundInert(false)
      if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus()
      returnFocus = null
    },
    dismiss() {
      if (!content?.dismiss) return false
      content.dismiss()
      return true
    },
  }
}
