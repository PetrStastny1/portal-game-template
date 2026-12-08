// Level select: the levels split into worlds of `levelsPerWorld`, one world per page. Opens on the world of the
// level the player is due to play next.

import type { Translate } from '../i18n/contract.ts'
import type { LevelRecord } from '../save/contract.ts'
import { icon } from './icons.ts'

export interface Progress {
  readonly results: Readonly<Record<number, LevelRecord>>
  readonly unlockedLevel: number
}

export interface LevelSelectOptions {
  levelCount: number
  levelsPerWorld: number
  text: Translate
  onSelect(level: number): void
  onBack(): void
}

export interface LevelSelect {
  readonly element: HTMLElement
  /** Shows the screen on the world of the next level to play and focuses that level. */
  show(progress: Progress): void
  hide(): void
  /** Draws the texts again after a language change. */
  render(): void
}

type TileState = 'locked' | 'next' | 'open' | 'done'

/** The lowest unlocked level without a win, or the last unlocked one when all of them are won. */
export function nextLevel({ results, unlockedLevel }: Progress): number {
  for (let level = 1; level <= unlockedLevel; level++) if (!results[level]) return level
  return unlockedLevel
}

function tileState(level: number, progress: Progress, upcoming: number): TileState {
  if (level > progress.unlockedLevel) return 'locked'
  if (progress.results[level]) return 'done'
  return level === upcoming ? 'next' : 'open'
}

export function createLevelSelect(options: LevelSelectOptions): LevelSelect {
  const { levelCount, levelsPerWorld, text } = options
  const worldCount = Math.ceil(levelCount / levelsPerWorld)
  let progress: Progress = { results: {}, unlockedLevel: 1 }
  let world = 1
  // Focus moves to the next level only for keyboard players; a focus ring after a tap or on load reads as a fault.
  let keyboardInput = false
  document.addEventListener('keydown', () => (keyboardInput = true), { capture: true })
  document.addEventListener('pointerdown', () => (keyboardInput = false), { capture: true })

  const element = document.createElement('section')
  element.className = 'screen level-select'
  element.hidden = true
  element.setAttribute('aria-labelledby', 'level-select-title')

  const sheet = document.createElement('div')
  sheet.className = 'sheet'

  const back = document.createElement('button')
  back.type = 'button'
  back.className = 'icon-button back'
  back.append(icon('back'))
  back.addEventListener('click', () => options.onBack())

  const title = document.createElement('h1')
  title.id = 'level-select-title'
  title.className = 'sheet-title'

  const totalStars = document.createElement('p')
  totalStars.className = 'total-stars'
  const totalStarsCount = document.createElement('span')
  totalStars.append(icon('star'), totalStarsCount)

  const pager = document.createElement('div')
  pager.className = 'world-pager'
  const previous = document.createElement('button')
  previous.type = 'button'
  previous.className = 'icon-button'
  previous.append(icon('previous'))
  previous.addEventListener('click', () => showWorld(world - 1))
  const next = document.createElement('button')
  next.type = 'button'
  next.className = 'icon-button'
  next.append(icon('next'))
  next.addEventListener('click', () => showWorld(world + 1))
  const worldHeading = document.createElement('div')
  worldHeading.className = 'world-heading'
  const worldTitle = document.createElement('h2')
  worldTitle.className = 'world-title'
  worldTitle.setAttribute('aria-live', 'polite')
  const pageDots = document.createElement('div')
  pageDots.className = 'page-dots'
  pageDots.setAttribute('role', 'img')
  for (let index = 0; index < worldCount; index++) pageDots.append(document.createElement('span'))
  worldHeading.append(worldTitle, pageDots)
  pager.append(previous, worldHeading, next)

  const grid = document.createElement('ol')
  grid.className = 'level-grid'
  grid.style.setProperty('--tiles', String(levelsPerWorld))
  grid.addEventListener('keydown', moveFocus)

  sheet.append(back, title, totalStars, pager, grid)
  element.append(sheet)
  element.addEventListener('keydown', (event) => {
    if (event.key === 'PageUp') showWorld(world - 1)
    else if (event.key === 'PageDown') showWorld(world + 1)
    else return
    event.preventDefault()
  })

  function tile(level: number, upcoming: number): HTMLLIElement {
    const state = tileState(level, progress, upcoming)
    const record = progress.results[level]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'level-tile'
    button.dataset.state = state
    button.dataset.level = String(level)
    const number = document.createElement('span')
    number.className = 'level-number'
    number.textContent = String(level)
    button.append(number)
    if (state === 'locked') {
      button.setAttribute('aria-disabled', 'true')
      button.setAttribute('aria-label', text('levelLocked', { level }))
      button.append(icon('lock'))
    } else {
      const stars = record?.stars ?? 0
      button.setAttribute('aria-label', record ? text('levelStars', { level, stars }) : text('level', { level }))
      const row = document.createElement('span')
      row.className = 'tile-stars'
      for (let index = 1; index <= 3; index++) {
        const star = icon('star')
        if (index <= stars) star.classList.add('earned')
        row.append(star)
      }
      button.append(row)
      button.addEventListener('click', () => options.onSelect(level))
    }
    const item = document.createElement('li')
    item.append(button)
    return item
  }

  function showWorld(target: number): void {
    if (target < 1 || target > worldCount) return
    const changed = target !== world
    world = target
    const first = (world - 1) * levelsPerWorld + 1
    const last = Math.min(levelCount, world * levelsPerWorld)
    const upcoming = nextLevel(progress)
    const tiles: HTMLLIElement[] = []
    for (let level = first; level <= last; level++) tiles.push(tile(level, upcoming))
    // Replacing a focused tile or disabling a focused arrow would drop keyboard focus to the page.
    const focusedTile = [...grid.querySelectorAll('.level-tile')].findIndex((button) => button === document.activeElement)
    grid.replaceChildren(...tiles)
    if (focusedTile >= 0) tiles[Math.min(focusedTile, tiles.length - 1)].querySelector('button')?.focus()
    if (changed) {
      grid.classList.remove('turning')
      // Reading the layout between the two class changes restarts the animation.
      void grid.offsetWidth
      grid.classList.add('turning')
    }
    worldTitle.textContent = text('world', { world })
    pageDots.setAttribute('aria-label', text('page', { page: world, pages: worldCount }))
    pageDots.querySelectorAll('span').forEach((dot, index) => dot.classList.toggle('current', index === world - 1))
    previous.disabled = world === 1
    next.disabled = world === worldCount
    if (document.activeElement === previous && previous.disabled) next.focus()
    if (document.activeElement === next && next.disabled) previous.focus()
  }

  function moveFocus(event: KeyboardEvent): void {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    steps.ArrowUp = -columns
    steps.ArrowDown = columns
    const step = steps[event.key]
    if (step === undefined || !(event.target instanceof HTMLButtonElement)) return
    const buttons = [...grid.querySelectorAll<HTMLButtonElement>('.level-tile')]
    const target = buttons[buttons.indexOf(event.target) + step]
    if (!target) return
    event.preventDefault()
    target.focus()
  }

  function render(): void {
    back.setAttribute('aria-label', text('back'))
    previous.setAttribute('aria-label', text('previousPage'))
    next.setAttribute('aria-label', text('nextPage'))
    title.textContent = text('selectLevel')
    const earned = Object.values(progress.results).reduce((sum, record) => sum + record.stars, 0)
    totalStarsCount.textContent = String(earned)
    totalStars.setAttribute('aria-label', text('stars', { stars: earned }))
    showWorld(world)
  }

  return {
    element,
    show(next) {
      progress = next
      const upcoming = nextLevel(progress)
      world = Math.ceil(upcoming / levelsPerWorld)
      render()
      element.hidden = false
      if (keyboardInput) grid.querySelector<HTMLButtonElement>(`[data-level="${upcoming}"]`)?.focus()
    },
    hide() {
      element.hidden = true
    },
    render,
  }
}
