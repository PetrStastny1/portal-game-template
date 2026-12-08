// The campaigns the `levels:*` scripts build and check. A new game adds its own entry here.

import { demoGame } from '../../src/demo/index.ts'
import { demoCampaign } from '../../src/demo/levels/campaign.ts'
import type { CampaignSettings } from './campaign.ts'

export interface RegisteredCampaign {
  settings: CampaignSettings<unknown, unknown, unknown>
  /** `GameDefinition.levelCount` of the game that plays the campaign. */
  levelCount: number
}

export const campaigns: readonly RegisteredCampaign[] = [{ settings: demoCampaign, levelCount: demoGame.levelCount }]
