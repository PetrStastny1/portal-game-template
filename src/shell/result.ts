// Result window of a level: stars, score and best score of a win with Next level and Play again; a loss offers
// Try again. Both lead back to the level select.

import type { LevelOutcome } from '../game/contract.ts'
import type { Translate } from '../i18n/contract.ts'
import type { LevelRecord } from '../save/contract.ts'
import { actionButton, type WindowContent } from './dialog.ts'
import { icon } from './icons.ts'

export interface ResultWindowOptions {
  text: Translate
  outcome: LevelOutcome
  /** The level's record after this attempt was saved; absent for a level that was never won. */
  record?: LevelRecord
  coinsEarned: number
  /** A next level exists, so the window offers it. */
  hasNext: boolean
  onNext(): void
  onReplay(): void
  onLevels(): void
}

function line(content: string, className: string): HTMLParagraphElement {
  const paragraph = document.createElement('p')
  paragraph.className = className
  paragraph.textContent = content
  return paragraph
}

export function resultWindow(options: ResultWindowOptions): WindowContent {
  const { text, outcome } = options
  const levels = actionButton(text('levels'), options.onLevels, false, 'levels')
  if (outcome.kind === 'lost') {
    return {
      title: text('levelFailed'),
      body: [line(text('level', { level: outcome.level }), 'window-text')],
      actions: [actionButton(text('retry'), options.onReplay, true, 'restart'), levels],
    }
  }

  const stars = document.createElement('div')
  stars.className = 'result-stars'
  stars.setAttribute('role', 'img')
  stars.setAttribute('aria-label', text('stars', { stars: outcome.stars }))
  for (let index = 1; index <= 3; index++) {
    const star = icon('star')
    if (index <= outcome.stars) star.classList.add('earned')
    star.style.setProperty('--order', String(index - 1))
    stars.append(star)
  }
  const body: Node[] = [line(text('level', { level: outcome.level }), 'window-text'), stars]
  const scores = document.createElement('div')
  scores.className = 'result-scores'
  scores.append(line(text('score', { score: outcome.score }), 'capsule'))
  if (options.record) scores.append(line(text('best', { best: options.record.best }), 'capsule'))
  if (options.coinsEarned > 0) {
    const coins = line(text('coinsEarned', { coins: options.coinsEarned }), 'capsule')
    coins.prepend(icon('coins'))
    scores.append(coins)
  }
  body.push(scores)

  const replay = actionButton(text('replay'), options.onReplay, !options.hasNext, 'restart')
  const actions = options.hasNext ? [actionButton(text('nextLevel'), options.onNext, true, 'next'), replay, levels] : [replay, levels]
  return { title: text('levelComplete'), body, actions }
}
