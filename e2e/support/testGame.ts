// A game that only follows the contract, served in place of src/game/index.ts by `useTestGame`. The shell tests drive
// it through `window.__testGame`, so they never depend on how a real game is played.

import type { GameDefinition } from '../../src/game/contract.ts'
import type { Stars } from '../../src/save/contract.ts'

export interface TestGameControl {
  /** Every contract call the shell made, in order. */
  readonly calls: string[]
  win(stars: Stars, score: number): void
  lose(): void
  requestPause(): void
  /** The game offers the skip button for a tutorial step; the call log gets `tutorial skipped` when it is pressed. */
  offerTutorialSkip(): void
}

export interface TestGameFailures {
  create?: number
  startLevel?: number
}

declare global {
  interface Window {
    __testGame?: TestGameControl
    /** How many times `create` and `startLevel` fail before they work; set before the page loads. */
    __testGameFailures?: TestGameFailures
  }
}

const calls: string[] = []

export const testGame: GameDefinition<null> = {
  levelCount: 3,
  betterScore: 'lower',
  storage: { initial: () => null, parse: () => null },
  createTitleScene(host) {
    calls.push('titleScene.create')
    host.dataset.scene = 'test'
    return {
      resize: ({ width, height }) => calls.push(`titleScene.resize ${width > 0 && height > 0}`),
      resume: () => calls.push('titleScene.resume'),
      pause: () => calls.push('titleScene.pause'),
    }
  },
  create(_host, services) {
    const failures = window.__testGameFailures ?? {}
    let level = 0
    const finish = (outcome: Parameters<typeof services.reportOutcome>[0]) => {
      services.gameplayStop()
      services.reportOutcome(outcome)
    }
    const win = (stars: Stars, score: number) => finish({ kind: 'won', level, stars, score })
    window.__testGame = {
      calls,
      win,
      lose: () => finish({ kind: 'lost', level }),
      requestPause: () => services.requestPause(),
      offerTutorialSkip: () => void services.tutorial.offerSkip(() => calls.push('tutorial skipped')),
    }
    calls.push('create')
    if (failures.create) {
      failures.create--
      throw new Error('Test game: create failed')
    }
    return {
      async startLevel(next) {
        calls.push(`startLevel ${next}`)
        if (failures.startLevel) {
          failures.startLevel--
          throw new Error('Test game: startLevel failed')
        }
        level = next
        services.gameplayStart()
      },
      restart() {
        calls.push('restart')
        services.gameplayStart()
      },
      pause: () => calls.push('pause'),
      resume: () => calls.push('resume'),
      resize: ({ width, height, pixelRatio }) => calls.push(`resize ${width}x${height}@${pixelRatio}`),
      languageChanged: () => calls.push(`languageChanged ${services.language()} ${services.text('play')}`),
      destroy: () => calls.push('destroy'),
      playSolution: async () => win(3, 7),
    }
  },
}
