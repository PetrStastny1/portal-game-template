// Contract of the saved profile: settings and progress of one player. Described in docs/plan/API.md, "Úložiště a
// profil". Owned by WP1. The profile knows nothing about how the game draws itself.

import type { Language } from '../config.ts'
import type { GameDefinition } from '../game/contract.ts'
import type { KeyValueStore } from '../platform/contract.ts'

/** Raised whenever the stored shape changes; the save layer migrates older profiles step by step. */
export const profileVersion = 1

/** A local calendar date, `YYYY-MM-DD`. */
export type LocalDate = string

export type Stars = 1 | 2 | 3

export interface Settings {
  music: boolean
  effects: boolean
  /** Kept even where the device cannot vibrate; the switch is only shown where it can. */
  vibration: boolean
  /** Absent until the player picks a language; the browser language applies meanwhile. */
  language?: Language
}

/** The best of all wins of one level. A level without a record has not been completed yet. */
export interface LevelRecord {
  stars: Stars
  /** The game's own score (moves, time, points); which end is better is `GameDefinition.betterScore`. */
  best: number
}

/** The day of the 7-day reward row (1–7) claimed on a local date. */
export interface DailyClaim {
  date: LocalDate
  day: number
}

export interface Profile<GameData> {
  version: typeof profileVersion
  settings: Settings
  /** Keyed by level number, counted from 1. */
  results: Record<number, LevelRecord>
  /**
   * The highest level the player may start. Starts at 1, rises by winning the level below it and never exceeds
   * `SaveOptions.levelCount`.
   */
  unlockedLevel: number
  coins: number
  daily?: DailyClaim
  /** The local date of the very first start; the daily reward window waits until a later day. */
  firstVisit?: LocalDate
  /** The game's own saved state, read and checked by the game's `GameDataCodec`. */
  game: GameData
}

/**
 * How the template stores a game's own part of the profile. `parse` gets whatever was stored (also corrupted or
 * older data) and returns a valid value, falling back to `initial()`; it never throws.
 */
export interface GameDataCodec<GameData> {
  initial(): GameData
  parse(stored: unknown): GameData
}

/** A won level as the game reports it. */
export interface LevelWin {
  level: number
  stars: Stars
  score: number
}

export interface DailyOffer {
  /** The day of the row offered today, 1–7. */
  day: number
  coins: number
  claimable: boolean
}

/**
 * The profile in memory with every change written through to the store at once. Reads never throw: missing,
 * corrupted or blocked storage gives the default profile, and `persistent` then tells the player that progress may
 * be lost. Every change applies to the profile as currently stored, so it keeps what another tab of the game saved
 * meanwhile; `profile` itself is refreshed only by a change.
 */
export interface SaveService<GameData> {
  readonly profile: Readonly<Profile<GameData>>
  /** False when the store cannot be written; changes then live only until the page closes. */
  readonly persistent: boolean
  /**
   * True when no profile was found at start, the player's very first launch, and also when the store could not be
   * read at all, since nothing is known about an earlier profile then.
   */
  readonly fresh: boolean

  updateSettings(change: Partial<Settings>): void
  /**
   * Keeps the more stars and the better score (`SaveOptions.betterScore`), and unlocks the next level up to
   * `SaveOptions.levelCount`.
   */
  recordWin(win: LevelWin): void
  /** A negative amount spends; the caller checks `profile.coins` first, so the balance never goes below zero. */
  addCoins(amount: number): void
  dailyOffer(today: LocalDate): DailyOffer
  /** Pays today's coins times `multiplier` (2 after a rewarded ad) and returns them; 0 when already claimed today. */
  claimDaily(today: LocalDate, multiplier: 1 | 2): number
  setGameData(data: GameData): void
}

/**
 * What `createSave` in src/save/index.ts needs. The profile lives under `<gameConfig.id>.profile` in `portalStore` when
 * the platform has one, otherwise in `localStorage`; a local profile moves to an empty portal store once.
 */
export interface SaveOptions<GameData> {
  portalStore?: KeyValueStore
  codec: GameDataCodec<GameData>
  /** `game.betterScore`, passed on by `src/main.ts`. */
  betterScore: GameDefinition<GameData>['betterScore']
  /**
   * The number of levels the level select shows (`game.levelCount`, or `__gameTestLevelCount` in development). When
   * the profile is read, `unlockedLevel` becomes the higher of the stored value and the level after the highest won
   * one, lowered to this count, so levels added by an update unlock after the last won one.
   */
  levelCount: number
  /** Today's local date, recorded as `firstVisit` of a fresh profile. */
  today: LocalDate
}

/** The coins of days 1–7 of the daily reward row. */
export const dailyRewardCoins = [10, 15, 20, 25, 30, 40, 100] as const

declare global {
  interface Window {
    /**
     * Development builds only: an e2e test sets this `YYYY-MM-DD` before the page loads to fix today's local date for
     * the daily reward and `firstVisit`. Production builds never read it.
     */
    __gameTestToday?: LocalDate
  }
}
