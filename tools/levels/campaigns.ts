// The campaigns the `levels:*` scripts build and check. A new game adds its own entry here. The registry and the
// tools import only rules and level data, never `src/<game>/index.ts`: the tools run in plain Node, where a game's
// rendering (Three.js, models, `?url` assets) cannot load.

import { levels as demoLevels } from '../../src/demo/levels/index.ts'
import { demoCampaign } from '../../src/demo/levels/campaign.ts'
import type { CampaignSettings } from './campaign.ts'

export interface RegisteredCampaign {
  settings: CampaignSettings<unknown, unknown, unknown>
  /** Delivered levels, the same count the game reports as `GameDefinition.levelCount`. */
  levelCount: number
}

export const campaigns: readonly RegisteredCampaign[] = [{ settings: demoCampaign, levelCount: demoLevels.length }]
