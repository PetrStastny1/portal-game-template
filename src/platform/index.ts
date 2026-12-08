import type { Platform } from './contract.ts'
import { localPlatform } from './local.ts'
import { connectPortal } from './startup.ts'

export async function createPlatform(): Promise<Platform> {
  if (import.meta.env.DEV && window.__gameTestPlatform) return window.__gameTestPlatform

  const portal = import.meta.env.VITE_PLATFORM
  if (portal !== 'crazygames' && portal !== 'poki') return localPlatform
  // Ads during Basic Launch break the portal's rules, so only an explicit Full Launch build asks for them.
  return connectPortal(portal, import.meta.env.VITE_CRAZYGAMES_LAUNCH === 'full' ? 'full' : 'basic')
}
