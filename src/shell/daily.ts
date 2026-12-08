// Daily reward window: the 7-day row of coins with today's day marked, Claim, and doubling through a rewarded ad
// where the platform offers ads.

import type { Translate } from '../i18n/contract.ts'
import { dailyRewardCoins, type DailyOffer } from '../save/contract.ts'
import { actionButton, rewardedActionButton, type WindowContent } from './dialog.ts'
import { icon } from './icons.ts'

export interface DailyWindowOptions {
  text: Translate
  offer: DailyOffer
  /** The platform offers rewarded ads, so the window shows the doubling button. */
  rewardedAds: boolean
  /** The last rewarded ad did not finish; the window says so and keeps the plain claim. */
  adFailed: boolean
  onClaim(multiplier: 1 | 2): void
  onClose(): void
}

export function dailyWindow(options: DailyWindowOptions): WindowContent {
  const { text, offer } = options
  const message = document.createElement('p')
  message.className = 'window-text'
  message.textContent = text('dailyRewardMessage')

  const row = document.createElement('ol')
  row.className = 'daily-row'
  dailyRewardCoins.forEach((coins, index) => {
    const day = index + 1
    const cell = document.createElement('li')
    cell.className = 'daily-day'
    cell.dataset.state = day < offer.day ? 'claimed' : day === offer.day ? 'today' : 'later'
    if (day === offer.day) cell.setAttribute('aria-current', 'date')
    const name = document.createElement('span')
    name.className = 'daily-name'
    name.textContent = text('day', { day })
    const amount = document.createElement('span')
    amount.className = 'daily-coins'
    amount.textContent = String(coins)
    cell.append(name, day < offer.day ? icon('check') : icon('coins'), amount)
    cell.setAttribute('aria-label', `${text('day', { day })}, ${text('coins', { coins })}`)
    row.append(cell)
  })

  const body: Node[] = [message, row]
  if (options.adFailed) {
    const notice = document.createElement('p')
    notice.className = 'notice'
    notice.setAttribute('role', 'status')
    notice.textContent = text('adUnavailable')
    body.push(notice)
  }

  const actions = [actionButton(text('dailyRewardClaim'), () => options.onClaim(1), true, 'coins')]
  if (options.rewardedAds) actions.push(rewardedActionButton(text('dailyRewardDouble'), () => options.onClaim(2)))
  return { title: text('dailyRewardTitle'), body, actions, dismiss: options.onClose }
}
