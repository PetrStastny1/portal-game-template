// The delivered levels, readable without the game: the level tools and the game both import this file.

import type { DeliveredLevel } from '../../../tools/levels/contract.ts'
import type { Level, Move } from '../rules.ts'
import levelsFile from './levels.json' with { type: 'json' }

// `npm test` runs levels:verify over this file, so it is trusted as it is.
export const levels = levelsFile as readonly DeliveredLevel<Level, Move>[]
