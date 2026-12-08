// Starts a portal SDK within the startup budget: one official script, then `init()`. Whatever goes wrong on the way
// (blocked script, missing SDK, rejected init, a CrazyGames domain that disables the SDK, the budget running out)
// leaves the game on the local platform instead of a broken or late SDK.

import type { Platform } from './contract.ts'
import { sdkStartupBudgetMs } from './contract.ts'
import { createCrazyGamesPlatform } from './crazygames.ts'
import type { CrazyGamesSdk } from './crazygames.ts'
import { localPlatform } from './local.ts'
import { createPokiPlatform } from './poki.ts'
import type { PokiSdk } from './poki.ts'

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSdk }
    PokiSDK?: PokiSdk
  }
}

export const sdkScripts = {
  crazygames: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
  poki: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
} as const

export type Portal = keyof typeof sdkScripts

export type CrazyGamesLaunch = 'basic' | 'full'

// Returns how to build the adapter rather than the adapter itself: building it already calls the SDK (the
// CrazyGames data probe), which must not happen once the budget has run out.
async function initialize(portal: Portal, launch: CrazyGamesLaunch): Promise<(() => Platform) | undefined> {
  if (portal === 'crazygames') {
    const sdk = window.CrazyGames?.SDK
    if (!sdk) return undefined
    await sdk.init()
    // `disabled` (any other domain) makes every later SDK call throw.
    if (sdk.environment !== 'crazygames' && sdk.environment !== 'local') return undefined
    return () => createCrazyGamesPlatform(sdk, launch === 'basic')
  }

  const sdk = window.PokiSDK
  if (!sdk) return undefined
  await sdk.init()
  return () => createPokiPlatform(sdk)
}

export function connectPortal(portal: Portal, launch: CrazyGamesLaunch): Promise<Platform> {
  const script = document.createElement('script')
  script.src = sdkScripts[portal]

  return new Promise((resolve) => {
    let settled = false
    const settle = (connect?: () => Platform) => {
      if (settled) return
      settled = true
      clearTimeout(deadline)
      if (!connect) script.remove()
      resolve(connect ? connect() : localPlatform)
    }
    const deadline = setTimeout(() => settle(), sdkStartupBudgetMs)

    script.addEventListener('error', () => settle(), { once: true })
    script.addEventListener('load', () => {
      // A removed script still runs once fetched; past the budget its SDK must not even be initialized.
      if (settled) return
      // A rejected init means the SDK cannot be used here; the game runs locally, as with a blocked script.
      initialize(portal, launch).then(settle, () => settle())
    }, { once: true })
    document.head.append(script)
  })
}
