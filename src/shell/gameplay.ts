// Joins what the game says (a level waits for the player) with what the shell knows (menus, windows, ads, a hidden
// tab). The game is frozen while anything holds it; the portal hears gameplay only while the game wants the player
// and nothing holds it, and the level's duration counts exactly that time.

/** Why the game must not run: start-up, a menu screen or a loading level, a window, an ad, a hidden tab. */
export type Hold = 'loading' | 'menu' | 'window' | 'ad' | 'hidden'

export interface GameplayEffects {
  /** Gameplay starts or stops for the portal. */
  portal(running: boolean): void
  /** The game freezes (`GameInstance.pause`) or runs again (`resume`). */
  freeze(frozen: boolean): void
}

export interface Gameplay {
  hold(reason: Hold): void
  release(reason: Hold): void
  isHeld(reason: Hold): boolean
  /** `GameServices.gameplayStart` / `gameplayStop` of the game. */
  gameWants(playing: boolean): void
  /** A new attempt of a level starts: its duration counts from zero. */
  newAttempt(): void
  /** Milliseconds the current attempt has been running for the portal. */
  duration(): number
}

export function createGameplay(effects: GameplayEffects, now: () => number, initial: readonly Hold[]): Gameplay {
  const holds = new Set<Hold>(initial)
  let wanted = false
  let frozen = holds.size > 0
  let runningSince: number | undefined
  let counted = 0

  function update(): void {
    const freeze = holds.size > 0
    const running = !freeze && wanted
    // Gameplay stops for the portal before the game freezes and starts only after it runs again.
    if (!running && runningSince !== undefined) {
      counted += now() - runningSince
      runningSince = undefined
      effects.portal(false)
    }
    if (freeze !== frozen) {
      frozen = freeze
      effects.freeze(freeze)
    }
    if (running && runningSince === undefined) {
      runningSince = now()
      effects.portal(true)
    }
  }

  return {
    hold(reason) {
      holds.add(reason)
      update()
    },
    release(reason) {
      holds.delete(reason)
      update()
    },
    isHeld: (reason) => holds.has(reason),
    gameWants(playing) {
      wanted = playing
      update()
    },
    newAttempt() {
      wanted = false
      update()
      counted = 0
    },
    duration: () => counted + (runningSince === undefined ? 0 : now() - runningSince),
  }
}
