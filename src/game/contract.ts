// Contract between the template (shell, services) and the game. Described in docs/plan/API.md, "Herní vrstva" and
// docs/specs/game-contract/spec.md. Owned by WP1.
//
// The game gets an empty host element and decides itself how to draw into it: DOM, a 2D canvas or WebGL (Three.js).
// Nothing here assumes one of them, and the template never looks inside the host.

import type { Effect } from '../audio/contract.ts'
import type { HapticPattern } from '../haptics/contract.ts'
import type { Language, Translate } from '../i18n/contract.ts'
import type { GameDataCodec, Stars } from '../save/contract.ts'

/** Size of the host element in CSS pixels and the device pixel ratio to render sharp at. */
export interface Viewport {
  width: number
  height: number
  pixelRatio: number
}

/** How a level ended, reported by the game once per attempt. */
export type LevelOutcome =
  | { kind: 'won'; level: number; stars: Stars; score: number }
  | { kind: 'lost'; level: number }

/** The game's own part of the saved profile. */
export interface GameStorage<GameData> {
  read(): GameData
  write(data: GameData): void
}

/** What the template gives the game. */
export interface GameServices<GameData> {
  readonly sound: { play(effect: Effect): void }
  readonly haptics: { pulse(pattern: HapticPattern): void }
  /** The current language; the player can switch it while a level runs (see `GameInstance.languageChanged`). */
  language(): Language
  /** Always translates into the current language. */
  readonly text: Translate
  /** Read at the moment of an animation: the player may change the system setting while playing. */
  prefersReducedMotion(): boolean
  readonly storage: GameStorage<GameData>
  /**
   * The level is playable and waits for the player. The portal hears gameplay start only while this holds and no
   * pause, window, ad or hidden tab stops it; the template tracks those itself.
   */
  gameplayStart(): void
  /** The level no longer needs the player, e.g. it was won or lost. */
  gameplayStop(): void
  /** The template saves the result, shows the result window and reports it to the portal. */
  reportOutcome(outcome: LevelOutcome): void
}

/** The running game, controlled by the template. */
export interface GameInstance {
  /** Shows level `level` (from 1) in its starting state. Resolves once it can be played; may load assets first. */
  startLevel(level: number): Promise<void>
  /** Restarts the current level from its starting state. */
  restart(): void
  /** Freezes time, animation and input (pause menu, ad, hidden tab). Calls while paused change nothing. */
  pause(): void
  resume(): void
  /** The host changed size or pixel ratio. Also called once after `create`, before the first `startLevel`. */
  resize(viewport: Viewport): void
  /** Optional: the player switched the language; redraw text the game draws itself. */
  languageChanged?(): void
  /** Releases everything the game created: listeners, timers, animation frames, GPU resources, child elements. */
  destroy(): void
  /**
   * Optional, for preview videos: plays the solution of the current level by itself at a watchable pace and resolves
   * when the level is won. The level must be started first.
   */
  playSolution?(): Promise<void>
}

export interface GameDefinition<GameData> {
  /** Number of levels the level select shows. */
  readonly levelCount: number
  /** Which score of `LevelOutcome` is the best one: fewer moves (`lower`) or more points (`higher`). */
  readonly betterScore: 'lower' | 'higher'
  readonly storage: GameDataCodec<GameData>
  /** `host` is empty, attached to the document and already has its size. */
  create(host: HTMLElement, services: GameServices<GameData>): GameInstance
}

declare global {
  interface Window {
    /**
     * Development builds only: an e2e test sets this before the page loads to make the level select show this many
     * levels (for example 120) with the current game. Production builds never read it.
     */
    __gameTestLevelCount?: number
  }
}
