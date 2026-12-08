import { deepStrictEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'
import type { AdOutcome } from './contract.ts'
import { createPokiPlatform } from './poki.ts'
import type { PokiSdk } from './poki.ts'

function fakeSdk(overrides: Partial<PokiSdk> = {}) {
  const calls: string[] = []
  const sdk: PokiSdk = {
    init: async () => undefined,
    gameLoadingFinished: () => calls.push('gameLoadingFinished'),
    gameplayStart: () => calls.push('gameplayStart'),
    gameplayStop: () => calls.push('gameplayStop'),
    commercialBreak: async () => calls.push('commercialBreak'),
    rewardedBreak: async () => false,
    getLanguage: () => 'cs',
    measure: (category, what, action) => calls.push(`measure:${category}:${what}:${action}`),
    ...overrides,
  }
  return { sdk, calls }
}

test('loading end and merged gameplay signals reach the SDK, gameplay only after the loading end', () => {
  const { sdk, calls } = fakeSdk()
  const platform = createPokiPlatform(sdk)

  equal(platform.id, 'poki')
  platform.loadingStart()
  platform.gameplayStart()
  platform.gameplayStart()
  deepStrictEqual(calls, [])
  platform.loadingStop()
  platform.gameplayStop()
  platform.gameplayStop()
  deepStrictEqual(calls, ['gameLoadingFinished', 'gameplayStart', 'gameplayStop'])
})

test('interstitial is a commercial break: completed when an ad ran, unavailable when none did', async () => {
  const shown = createPokiPlatform(fakeSdk({
    commercialBreak: async (onStart) => {
      onStart()
    },
  }).sdk)
  equal(shown.supportsAd('interstitial'), true)
  equal(await shown.requestAd('interstitial'), 'completed')

  const skipped = createPokiPlatform(fakeSdk({ commercialBreak: async () => undefined }).sdk)
  equal(await skipped.requestAd('interstitial'), 'unavailable')
})

test('rewarded is a rewarded break: completed, cancelled, unavailable or error', async () => {
  const cases: [PokiSdk['rewardedBreak'], AdOutcome][] = [
    [async (onStart) => (onStart(), true), 'completed'],
    [async (onStart) => (onStart(), false), 'cancelled'],
    [async () => false, 'unavailable'],
    [() => Promise.reject(new Error('broken')), 'error'],
    [() => {
      throw new Error('broken')
    }, 'error'],
  ]
  for (const [rewardedBreak, expected] of cases) {
    const platform = createPokiPlatform(fakeSdk({ rewardedBreak }).sdk)
    equal(platform.supportsAd('rewarded'), true)
    equal(await platform.requestAd('rewarded'), expected)
  }
})

test('a second request while a break is open is refused and gameplay waits for the break', async () => {
  let endBreak = () => undefined as void
  const { sdk, calls } = fakeSdk({
    commercialBreak: (onStart) => new Promise<void>((resolve) => {
      onStart()
      endBreak = resolve
    }),
  })
  const platform = createPokiPlatform(sdk)
  platform.loadingStop()
  platform.gameplayStart()

  const ad = platform.requestAd('interstitial')
  equal(await platform.requestAd('rewarded'), 'unavailable')
  endBreak()
  equal(await ad, 'completed')
  deepStrictEqual(calls, ['gameLoadingFinished', 'gameplayStart', 'gameplayStop', 'gameplayStart'])
})

test('level events become measure calls, ad events and progress are dropped, mute is false once', () => {
  const { sdk, calls } = fakeSdk()
  const platform = createPokiPlatform(sdk)

  platform.record({ type: 'level_start', level: 3 })
  platform.record({ type: 'level_restart', level: 3 })
  platform.record({ type: 'level_fail', level: 3 })
  platform.record({ type: 'level_win', level: 3, stars: 2, durationMs: 4000 })
  platform.record({ type: 'level_exit', level: 4 })
  platform.record({ type: 'ad_request', kind: 'rewarded' })
  platform.record({ type: 'ad_outcome', kind: 'rewarded', outcome: 'completed' })
  platform.reportProgress(50)
  deepStrictEqual(calls, [
    'measure:level:3:start',
    'measure:level:3:restart',
    'measure:level:3:fail',
    'measure:level:3:complete',
    'measure:level:4:exit',
  ])

  const heard: boolean[] = []
  platform.watchPortalMute((muted) => heard.push(muted))()
  deepStrictEqual(heard, [false])
  equal(platform.store, undefined)
})

test('the player\'s language is the one the SDK reports', () => {
  equal(createPokiPlatform(fakeSdk().sdk).language, 'cs')
})
