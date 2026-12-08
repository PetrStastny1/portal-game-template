import { deepStrictEqual, equal } from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { sdkStartupBudgetMs } from './contract.ts'
import type { CrazyGamesSdk } from './crazygames.ts'
import { localPlatform } from './local.ts'
import type { PokiSdk } from './poki.ts'
import { connectPortal, sdkScripts } from './startup.ts'

// The page around the adapter: a document head that takes script elements, and a window the SDK script fills in.
class FakeScript extends EventTarget {
  src = ''
  removed = false
  remove() {
    this.removed = true
  }
}

let scripts: FakeScript[] = []
const page = globalThis as unknown as { window: Partial<Window>; document: unknown }

beforeEach(() => {
  scripts = []
  page.window = {}
  page.document = {
    createElement: () => new FakeScript(),
    head: { append: (script: FakeScript) => scripts.push(script) },
  }
})

function crazyGamesSdk(options: { environment?: CrazyGamesSdk['environment']; init?: () => Promise<void> } = {}) {
  const calls: string[] = []
  const sdk = {
    environment: 'uninitialized' as CrazyGamesSdk['environment'],
    init: async () => {
      calls.push('init')
      await options.init?.()
      sdk.environment = options.environment ?? 'crazygames'
    },
    ad: { requestAd: () => calls.push('requestAd') },
    user: { systemInfo: { locale: 'en-US' } },
    data: {
      getItem: () => {
        calls.push('data.getItem')
        return null
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    },
    game: {
      loadingStart: () => calls.push('loadingStart'),
      loadingStop: () => calls.push('loadingStop'),
      gameplayStart: () => calls.push('gameplayStart'),
      gameplayStop: () => calls.push('gameplayStop'),
      settings: { muteAudio: false },
      addSettingsChangeListener: () => undefined,
      removeSettingsChangeListener: () => undefined,
    },
  } satisfies CrazyGamesSdk
  return { sdk, calls }
}

function pokiSdk(init: PokiSdk['init'] = async () => undefined): PokiSdk {
  return {
    init,
    gameLoadingFinished: () => undefined,
    gameplayStart: () => undefined,
    gameplayStop: () => undefined,
    commercialBreak: async () => undefined,
    rewardedBreak: async () => false,
    getLanguage: () => 'en',
  }
}

function loadScript(sdk: { crazyGames?: CrazyGamesSdk; poki?: PokiSdk }) {
  if (sdk.crazyGames) page.window.CrazyGames = { SDK: sdk.crazyGames }
  if (sdk.poki) page.window.PokiSDK = sdk.poki
  scripts[0].dispatchEvent(new Event('load'))
}

test('CrazyGames inserts the one official script and starts the Full Launch adapter after init', async () => {
  const { sdk, calls } = crazyGamesSdk()
  const startup = connectPortal('crazygames', 'full')

  equal(scripts.length, 1)
  equal(scripts[0].src, sdkScripts.crazygames)
  loadScript({ crazyGames: sdk })
  const platform = await startup

  equal(platform.id, 'crazygames')
  equal(platform.supportsAd('rewarded'), true)
  equal(platform.store, sdk.data)
  equal(scripts[0].removed, false)
  deepStrictEqual(calls, ['init', 'data.getItem'])
})

test('CrazyGames Basic Launch builds an adapter without ads', async () => {
  const { sdk } = crazyGamesSdk({ environment: 'local' })
  const startup = connectPortal('crazygames', 'basic')
  loadScript({ crazyGames: sdk })
  const platform = await startup

  equal(platform.id, 'crazygames')
  equal(platform.supportsAd('interstitial'), false)
  equal(platform.supportsAd('rewarded'), false)
})

test('Poki inserts the one official script and starts its adapter after init', async () => {
  const startup = connectPortal('poki', 'basic')

  equal(scripts.length, 1)
  equal(scripts[0].src, sdkScripts.poki)
  loadScript({ poki: pokiSdk() })
  const platform = await startup
  equal(platform.id, 'poki')
  equal(platform.supportsAd('interstitial'), true)
})

test('a script that fails to load falls back to the local platform and is removed', async () => {
  const startup = connectPortal('poki', 'full')
  scripts[0].dispatchEvent(new Event('error'))

  equal(await startup, localPlatform)
  equal(scripts[0].removed, true)
})

test('a loaded script without the SDK falls back to the local platform', async () => {
  for (const portal of ['crazygames', 'poki'] as const) {
    scripts = []
    const startup = connectPortal(portal, 'full')
    loadScript({})
    equal(await startup, localPlatform)
    equal(scripts[0].removed, true)
  }
})

test('a rejected init falls back to the local platform', async () => {
  const startup = connectPortal('poki', 'full')
  loadScript({ poki: pokiSdk(() => Promise.reject(new Error('blocked'))) })
  equal(await startup, localPlatform)

  scripts = []
  const crazyGames = connectPortal('crazygames', 'full')
  loadScript({ crazyGames: crazyGamesSdk({ init: () => Promise.reject(new Error('blocked')) }).sdk })
  equal(await crazyGames, localPlatform)
  equal(scripts[0].removed, true)
})

test('CrazyGames reporting the disabled environment falls back without another SDK call', async () => {
  const { sdk, calls } = crazyGamesSdk({ environment: 'disabled' })
  const startup = connectPortal('crazygames', 'full')
  loadScript({ crazyGames: sdk })

  equal(await startup, localPlatform)
  equal(scripts[0].removed, true)
  deepStrictEqual(calls, ['init'])
})

test('a start over the budget falls back to local, and a late init calls the SDK no more', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let finishInit = () => undefined as void
  const { sdk, calls } = crazyGamesSdk({ init: () => new Promise<void>((resolve) => (finishInit = resolve)) })
  const startup = connectPortal('crazygames', 'full')
  loadScript({ crazyGames: sdk })

  t.mock.timers.tick(sdkStartupBudgetMs - 1)
  let platform: unknown
  void startup.then((value) => (platform = value))
  await setImmediate()
  equal(platform, undefined, 'still within the budget')

  t.mock.timers.tick(1)
  equal(await startup, localPlatform)
  equal(scripts[0].removed, true)
  finishInit()
  await setImmediate()
  deepStrictEqual(calls, ['init'])
})

test('a script that never loads falls back to local when the budget ends', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const startup = connectPortal('poki', 'full')
  t.mock.timers.tick(sdkStartupBudgetMs)

  equal(await startup, localPlatform)
  equal(scripts[0].removed, true)
})

test('a script that loads after the budget is not initialized', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { sdk, calls } = crazyGamesSdk()
  const startup = connectPortal('crazygames', 'full')
  t.mock.timers.tick(sdkStartupBudgetMs)
  equal(await startup, localPlatform)

  loadScript({ crazyGames: sdk })
  await setImmediate()
  deepStrictEqual(calls, [])
})

test('the local platform offers no ads, no portal mute and no portal store', async () => {
  equal(localPlatform.id, 'local')
  for (const kind of ['interstitial', 'rewarded'] as const) {
    equal(localPlatform.supportsAd(kind), false)
    equal(await localPlatform.requestAd(kind), 'unavailable')
  }
  const heard: boolean[] = []
  localPlatform.watchPortalMute((muted) => heard.push(muted))()
  deepStrictEqual(heard, [false])
  equal(localPlatform.store, undefined)
})
