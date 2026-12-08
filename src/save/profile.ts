// Reading a stored profile: version check, migrations step by step, and repair of every part that is not valid.

import { gameConfig } from '../config.ts'
import type { Language } from '../config.ts'
import type { KeyValueStore } from '../platform/contract.ts'
import { dailyRewardCoins, profileVersion } from './contract.ts'
import type { DailyClaim, GameDataCodec, LevelRecord, LocalDate, Profile, Settings } from './contract.ts'

export const profileKey = `${gameConfig.id}.profile`

/**
 * `migrations[n - 1]` turns a stored profile of version n into version n + 1, so `profileVersion` is always
 * `migrations.length + 1`. Raising `profileVersion` means appending the step from the previous shape here.
 */
export const migrations: readonly ((stored: Record<string, unknown>) => Record<string, unknown>)[] = []

export type StoredProfile<GameData> =
  /** Nothing stored yet. */
  | { kind: 'missing' }
  /** Saved by a newer build; this build must neither read nor overwrite it. */
  | { kind: 'newer' }
  | { kind: 'found'; profile: Profile<GameData> }

interface ReadOptions<GameData> {
  codec: GameDataCodec<GameData>
  levelCount: number
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toISOString().startsWith(value)
}

export function defaultProfile<GameData>(codec: GameDataCodec<GameData>, today: LocalDate): Profile<GameData> {
  return {
    version: profileVersion,
    settings: { music: true, effects: true, vibration: true },
    results: {},
    unlockedLevel: 1,
    coins: 0,
    firstVisit: today,
    game: codec.initial(),
  }
}

/** Applies the migrations from `version` up to `profileVersion`, one version at a time. */
export function migrate(
  stored: Record<string, unknown>,
  version: number,
  steps: typeof migrations = migrations,
): Record<string, unknown> {
  let migrated = stored
  for (let from = version; from <= steps.length; from++) migrated = steps[from - 1](migrated)
  return migrated
}

function readSettings(stored: unknown): Settings {
  const source = isRecord(stored) ? stored : {}
  const flag = (value: unknown) => (typeof value === 'boolean' ? value : true)
  const settings: Settings = { music: flag(source.music), effects: flag(source.effects), vibration: flag(source.vibration) }
  if (gameConfig.languages.includes(source.language as Language)) settings.language = source.language as Language
  return settings
}

function readResults(stored: unknown): Record<number, LevelRecord> {
  const results: Record<number, LevelRecord> = {}
  if (!isRecord(stored)) return results
  for (const [key, entry] of Object.entries(stored)) {
    const level = Number(key)
    if (!Number.isSafeInteger(level) || level < 1 || String(level) !== key || !isRecord(entry)) continue
    const { stars, best } = entry
    if ((stars === 1 || stars === 2 || stars === 3) && typeof best === 'number' && Number.isFinite(best)) {
      results[level] = { stars, best }
    }
  }
  return results
}

function readDaily(stored: unknown): DailyClaim | undefined {
  if (!isRecord(stored) || !isLocalDate(stored.date)) return undefined
  const day = stored.day
  if (!Number.isInteger(day) || (day as number) < 1 || (day as number) > dailyRewardCoins.length) return undefined
  return { date: stored.date, day: day as number }
}

/** Keeps every valid part of a stored current-version profile and replaces the rest with defaults. */
function repair<GameData>(stored: Record<string, unknown>, options: ReadOptions<GameData>): Profile<GameData> {
  const unlocked = Number.isSafeInteger(stored.unlockedLevel) && (stored.unlockedLevel as number) >= 1
    ? (stored.unlockedLevel as number)
    : 1
  const results = readResults(stored.results)
  // The stored value was capped by the level count of the build that saved it; a won level unlocks the next one again
  // once an update adds levels above it.
  const highestWon = Math.max(0, ...Object.keys(results).map(Number))
  const profile: Profile<GameData> = {
    version: profileVersion,
    settings: readSettings(stored.settings),
    results,
    unlockedLevel: Math.min(Math.max(unlocked, highestWon + 1), options.levelCount),
    coins: isCount(stored.coins) ? stored.coins : 0,
    game: options.codec.parse(stored.game),
  }
  const daily = readDaily(stored.daily)
  if (daily) profile.daily = daily
  if (isLocalDate(stored.firstVisit)) profile.firstVisit = stored.firstVisit
  return profile
}

/** Throws only when the store itself throws (blocked storage). */
export function readProfile<GameData>(store: KeyValueStore, options: ReadOptions<GameData>): StoredProfile<GameData> {
  const raw = store.getItem(profileKey)
  if (raw === null) return { kind: 'missing' }

  let stored: unknown
  try {
    stored = JSON.parse(raw)
  } catch {
    // Unreadable JSON keeps nothing; the default profile replaces it with the next change.
    stored = {}
  }
  if (!isRecord(stored)) stored = {}
  const record = stored as Record<string, unknown>
  const version = record.version
  if (typeof version === 'number' && version > profileVersion) return { kind: 'newer' }
  // A version that is missing or not a whole number from 1 is damage, not an older shape: repair it as current.
  const current = Number.isInteger(version) && (version as number) >= 1 ? migrate(record, version as number) : record
  return { kind: 'found', profile: repair(current, options) }
}
