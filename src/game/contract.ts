// Contract between the template (shell, services) and the game. Described in docs/plan/API.md, "Herní vrstva" and
// docs/specs/game-contract/spec.md. Owned by WP1.
//
// The game gets an empty host element and decides itself how to draw into it: DOM, a 2D canvas or WebGL (Three.js).
// Nothing here assumes one of them, and the template never looks inside the host.

import type { Effect } from '../audio/contract.ts'
import type { HapticPattern } from '../haptics/contract.ts'
import type { Language, Translate } from '../i18n/contract.ts'
import type { GameDataCodec, LevelWin } from '../save/contract.ts'

/** Size of the host element in CSS pixels and the device pixel ratio to render sharp at. */
export interface Viewport {
  width: number
  height: number
  pixelRatio: number
}

/** How a level ended, reported by the game once per attempt. */
export type LevelOutcome = ({ kind: 'won' } & LevelWin) | ({ kind: 'lost' } & Pick<LevelWin, 'level'>)

/** The game's own part of the saved profile. */
export interface GameStorage<GameData> {
  read(): GameData
  write(data: GameData): void
}

/**
 * What the template gives the game. Texts never inflect by number: write them so a bare number fits (`Coins: 20`),
 * there are no plural forms.
 */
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
  /**
   * Asks the template to pause, for example after the game lost pointer lock. The template opens its pause menu and
   * calls `GameInstance.pause`; the request changes nothing when the game is already paused or no level runs.
   */
  requestPause(): void
  /**
   * Portals ask for a tutorial the player can skip. While a tutorial step runs, the game calls `offerSkip`; the
   * template shows its skip button over the level and calls `onSkip` when the player presses it. The game then ends the
   * tutorial and remembers that in its own data (`storage`) so later runs start without it. The returned function
   * withdraws the button when the tutorial ends on its own; the template also withdraws it when the level is left.
   * A second `offerSkip` replaces the first.
   */
  readonly tutorial: { offerSkip(onSkip: () => void): () => void }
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
   * when the level is won. The level must be started first. The solution comes from the level data, which the level
   * tools computed beforehand; the game never runs the solver.
   */
  playSolution?(): Promise<void>
}

/**
 * An animated scene on the title screen, behind the title and its buttons. The game draws into the host (DOM, canvas or
 * WebGL) and keeps it light and calm: the title text lies on it. It lives as long as the page; the template never
 * destroys it.
 */
export interface TitleScene {
  /** The host changed size or pixel ratio. Called once after `createTitleScene`, before the first `resume`. */
  resize(viewport: Viewport): void
  /** Starts or continues the animation; called whenever the title screen becomes visible. */
  resume(): void
  /** Stops all animation frames and timers; called whenever the title screen is not visible. Draws nothing more. */
  pause(): void
}

export interface GameDefinition<GameData> {
  /** Number of levels the level select shows. */
  readonly levelCount: number
  /**
   * Which score of `LevelOutcome` is the best one: fewer moves (`lower`) or more points (`higher`). Defined only here;
   * `src/main.ts` passes it on to the save layer (`SaveOptions.betterScore`).
   */
  readonly betterScore: 'lower' | 'higher'
  readonly storage: GameDataCodec<GameData>
  /** `host` is empty, attached to the document and already has its size. */
  create(host: HTMLElement, services: GameServices<GameData>): GameInstance
  /**
   * Optional: draws the title screen's scene. Called once, the first time the title screen shows (after the screen is shown and usable; when it throws, the error
   * propagates from the title's `show`, the screen stays usable and the next show tries again), with an empty host
   * that fills the screen behind the title. Without it the title shows the backdrop pictures. With
   * `prefers-reduced-motion` the template still resumes the scene: the game reads `prefersReducedMotion` and draws a
   * still picture instead of moving.
   */
  createTitleScene?(host: HTMLElement, services: Pick<GameServices<GameData>, 'prefersReducedMotion'>): TitleScene
}

/**
 * Development builds only: lets the video tools (`media:*`, WP6), which run against the dev server, drive the game
 * without clicking through the screens. `src/main.ts` sets it as `window.__gameTestControl`.
 */
export interface GameTestControl {
  /**
   * Opens level `level` (from 1) straight away: no title screen, daily reward or first-launch window. Resolves once
   * the level can be played. Rejects with a `RangeError` for a level outside 1–`GameDefinition.levelCount`.
   */
  openLevel(level: number): Promise<void>
  /**
   * Runs `GameInstance.playSolution` on the open level and resolves when the playback ends. Rejects when the game has
   * no `playSolution` or no level is open.
   */
  playSolution(): Promise<void>
}

declare global {
  interface Window {
    /** Set by `src/main.ts` in development builds only, see `GameTestControl`. Production builds never define it. */
    __gameTestControl?: GameTestControl
    /**
     * Development builds only: an e2e test sets this before the page loads to make the level select show this many
     * levels (for example 120) with the current game. Production builds never read it.
     */
    __gameTestLevelCount?: number
  }
}
