import { deepStrictEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import type { AdOutcome } from './contract.ts'
import { createCrazyGamesPlatform } from './crazygames.ts'
import type { CrazyGamesSdk } from './crazygames.ts'
import { adTimeLimitMs } from './portal.ts'

type AdCallbacks = Parameters<CrazyGamesSdk['ad']['requestAd']>[1]
type SettingsListener = Parameters<CrazyGamesSdk['game']['addSettingsChangeListener']>[0]

/** A stand-in for the SDK that records every call it gets. */
function fakeSdk(overrides: { requestAd?: CrazyGamesSdk['ad']['requestAd']; data?: CrazyGamesSdk['data'] } = {}) {
  const calls: string[] = []
  const settingsListeners = new Set<SettingsListener>()
  const settings = { muteAudio: false }
  const sdk: CrazyGamesSdk = {
    init: async () => undefined,
    environment: 'crazygames',
    ad: {
      requestAd: overrides.requestAd ?? ((kind) => {
        calls.push(`ad:${kind}`)
      }),
    },
    data: overrides.data ?? { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
    user: { systemInfo: { locale: 'cs-CZ' } },
    game: {
      loadingStart: () => calls.push('loadingStart'),
      loadingStop: () => calls.push('loadingStop'),
      gameplayStart: () => calls.push('gameplayStart'),
      gameplayStop: () => calls.push('gameplayStop'),
      reportGameCompletedPercentage: (percentage) => calls.push(`progress:${percentage}`),
      settings,
      addSettingsChangeListener: (listener) => settingsListeners.add(listener),
      removeSettingsChangeListener: (listener) => settingsListeners.delete(listener),
    },
  }
  const changeSettings = (muteAudio: boolean) => {
    settings.muteAudio = muteAudio
    for (const listener of settingsListeners) listener({ ...settings })
  }
  return { sdk, calls, settingsListeners, changeSettings }
}

/** An SDK whose ad requests wait until the test answers them. */
function pendingAds() {
  const requests: { kind: string; callbacks: AdCallbacks }[] = []
  const requestAd: CrazyGamesSdk['ad']['requestAd'] = (kind, callbacks) => {
    requests.push({ kind, callbacks })
  }
  return { requests, requestAd }
}

test('loading and gameplay signals reach the SDK, gameplay only after the loading end and never twice', () => {
  const { sdk, calls } = fakeSdk()
  const platform = createCrazyGamesPlatform(sdk, false)

  equal(platform.id, 'crazygames')
  platform.loadingStart()
  platform.gameplayStart()
  deepStrictEqual(calls, ['loadingStart'])
  platform.loadingStop()
  platform.loadingStop()
  platform.gameplayStart()
  platform.gameplayStop()
  platform.gameplayStop()
  platform.gameplayStart()
  deepStrictEqual(calls, ['loadingStart', 'loadingStop', 'gameplayStart', 'gameplayStop', 'gameplayStart'])
})

test('Basic Launch offers no ads and never asks the SDK for one', async () => {
  const { sdk, calls } = fakeSdk()
  const platform = createCrazyGamesPlatform(sdk, true)

  for (const kind of ['interstitial', 'rewarded'] as const) {
    equal(platform.supportsAd(kind), false)
    equal(await platform.requestAd(kind), 'unavailable')
  }
  deepStrictEqual(calls, [])
})

test('Full Launch maps interstitial to midgame and rewarded to rewarded and resolves once', async () => {
  const { requests, requestAd } = pendingAds()
  const platform = createCrazyGamesPlatform(fakeSdk({ requestAd }).sdk, false)

  equal(platform.supportsAd('interstitial'), true)
  equal(platform.supportsAd('rewarded'), true)

  const interstitial = platform.requestAd('interstitial')
  requests[0].callbacks.adStarted()
  requests[0].callbacks.adFinished()
  requests[0].callbacks.adError({ code: 'other' })
  equal(await interstitial, 'completed')

  const rewarded = platform.requestAd('rewarded')
  let outcome: AdOutcome | undefined
  void rewarded.then((value) => {
    outcome = value
  })
  requests[1].callbacks.adStarted()
  await setImmediate()
  equal(outcome, undefined, 'a rewarded ad that started has not finished yet')
  requests[1].callbacks.adFinished()
  equal(await rewarded, 'completed')
  deepStrictEqual(requests.map((request) => request.kind), ['midgame', 'rewarded'])
})

test('ad errors map to unavailable for no ad and to error for a failure, also when the call rejects or throws', async () => {
  const cases: [unknown, AdOutcome][] = [
    [{ code: 'adsDisabled', message: '' }, 'unavailable'],
    [{ code: 'unfilled', message: '' }, 'unavailable'],
    [{ code: 'adblock', message: '' }, 'unavailable'],
    [{ code: 'adCooldown', message: '' }, 'unavailable'],
    [{ code: 'other', message: '' }, 'error'],
    [new Error('broken'), 'error'],
  ]
  for (const [error, expected] of cases) {
    const viaCallback = createCrazyGamesPlatform(fakeSdk({ requestAd: (_kind, { adError }) => adError(error) }).sdk, false)
    equal(await viaCallback.requestAd('rewarded'), expected)
    const viaRejection = createCrazyGamesPlatform(fakeSdk({ requestAd: () => Promise.reject(error) }).sdk, false)
    equal(await viaRejection.requestAd('interstitial'), expected)
    const viaThrow = createCrazyGamesPlatform(fakeSdk({
      requestAd: () => {
        throw error
      },
    }).sdk, false)
    equal(await viaThrow.requestAd('rewarded'), expected)
  }
})

test('a second request while one is open is refused without asking the SDK', async () => {
  const { requests, requestAd } = pendingAds()
  const platform = createCrazyGamesPlatform(fakeSdk({ requestAd }).sdk, false)

  const first = platform.requestAd('interstitial')
  equal(await platform.requestAd('rewarded'), 'unavailable')
  equal(requests.length, 1)
  requests[0].callbacks.adFinished()
  equal(await first, 'completed')
})

test('gameplay stays stopped while an ad is open and the last requested state follows it', async () => {
  const { requests, requestAd } = pendingAds()
  const { sdk, calls } = fakeSdk({ requestAd })
  const platform = createCrazyGamesPlatform(sdk, false)
  platform.loadingStop()
  platform.gameplayStart()

  const ad = platform.requestAd('interstitial')
  platform.gameplayStop()
  platform.gameplayStart()
  deepStrictEqual(calls, ['loadingStop', 'gameplayStart', 'gameplayStop'])
  requests[0].callbacks.adFinished()
  await ad
  deepStrictEqual(calls, ['loadingStop', 'gameplayStart', 'gameplayStop', 'gameplayStart'])
})

test('an SDK that never answers is ended with error after the time limit', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { requests, requestAd } = pendingAds()
  const platform = createCrazyGamesPlatform(fakeSdk({ requestAd }).sdk, false)

  const ad = platform.requestAd('rewarded')
  t.mock.timers.tick(adTimeLimitMs)
  equal(await ad, 'error')
  requests[0].callbacks.adFinished()

  const next = platform.requestAd('interstitial')
  equal(requests.length, 2, 'a new request reaches the SDK again')
  requests[1].callbacks.adFinished()
  equal(await next, 'completed')
})

test('portal mute is reported at once and on every change of muteAudio, until unsubscribed', () => {
  const { sdk, settingsListeners, changeSettings } = fakeSdk()
  const platform = createCrazyGamesPlatform(sdk, true)
  const heard: boolean[] = []

  sdk.game.settings.muteAudio = true
  const unsubscribe = platform.watchPortalMute((muted) => heard.push(muted))
  changeSettings(true)
  changeSettings(false)
  changeSettings(true)
  unsubscribe()
  changeSettings(false)
  deepStrictEqual(heard, [true, false, true])
  equal(settingsListeners.size, 0)
})

test('progress is reported in whole percentages, events are ignored', () => {
  const { sdk, calls } = fakeSdk()
  const platform = createCrazyGamesPlatform(sdk, false)

  platform.reportProgress(33.9)
  platform.reportProgress(100)
  platform.record({ type: 'level_start', level: 1 })
  deepStrictEqual(calls, ['progress:33', 'progress:100'])

  delete sdk.game.reportGameCompletedPercentage
  platform.reportProgress(50)
  deepStrictEqual(calls, ['progress:33', 'progress:100'])
})

test('Progress Save is the store when the data module works and absent when it is disabled or fails', () => {
  const data = new Map<string, string>()
  const working = createCrazyGamesPlatform(fakeSdk({
    data: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key),
    },
  }).sdk, false)
  working.store?.setItem('key', 'value')
  equal(data.get('key'), 'value')

  for (const failure of [{ code: 'dataModuleDisabled', message: 'disabled' }, new Error('broken')]) {
    const fail = () => {
      throw failure
    }
    const platform = createCrazyGamesPlatform(fakeSdk({ data: { getItem: fail, setItem: fail, removeItem: fail } }).sdk, false)
    equal(platform.store, undefined)
  }
})

test('the player\'s language is the locale from the SDK system info', () => {
  equal(createCrazyGamesPlatform(fakeSdk().sdk, false).language, 'cs-CZ')
})
