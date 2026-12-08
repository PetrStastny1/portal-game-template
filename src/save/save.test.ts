import { deepStrictEqual, equal, ok } from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { gameConfig } from '../config.ts'
import type { KeyValueStore } from '../platform/contract.ts'
import { dailyRewardCoins, profileVersion } from './contract.ts'
import type { GameDataCodec, SaveOptions } from './contract.ts'
import { createSave } from './index.ts'

const key = `${gameConfig.id}.profile`

/** A store like `localStorage` or `SDK.data` that can be switched to fail like blocked or full storage. */
class MemoryStore implements KeyValueStore {
  readonly entries = new Map<string, string>()
  failReads = false
  failWrites = false
  writes = 0

  getItem(name: string) {
    if (this.failReads) throw new DOMException('blocked', 'SecurityError')
    return this.entries.get(name) ?? null
  }

  setItem(name: string, value: string) {
    if (this.failWrites) throw new DOMException('full', 'QuotaExceededError')
    this.writes++
    this.entries.set(name, value)
  }

  removeItem(name: string) {
    this.entries.delete(name)
  }
}

let local: MemoryStore
let localBlocked: boolean

beforeEach(() => {
  local = new MemoryStore()
  localBlocked = false
  // As in a portal iframe with blocked storage, even reading `localStorage` throws.
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      if (localBlocked) throw new DOMException('blocked', 'SecurityError')
      return local
    },
  })
})

interface GameData {
  moves: number
}

const codec: GameDataCodec<GameData> = {
  initial: () => ({ moves: 0 }),
  parse: (stored) =>
    typeof stored === 'object' && stored !== null && 'moves' in stored && typeof stored.moves === 'number'
      ? { moves: stored.moves }
      : { moves: 0 },
}

function options(change: Partial<SaveOptions<GameData>> = {}): SaveOptions<GameData> {
  return { codec, betterScore: 'lower', levelCount: 10, today: '2026-12-08', ...change }
}

const stored = (store: MemoryStore) => JSON.parse(store.entries.get(key) ?? 'null')

test('a first start gives the default profile, marks it fresh and saves it with the first visit', () => {
  const save = createSave(options())

  equal(save.fresh, true)
  equal(save.persistent, true)
  deepStrictEqual(save.profile, {
    version: profileVersion,
    settings: { music: true, effects: true, vibration: true },
    results: {},
    unlockedLevel: 1,
    coins: 0,
    firstVisit: '2026-12-08',
    game: { moves: 0 },
  })
  deepStrictEqual(stored(local), save.profile)

  const later = createSave(options({ today: '2026-12-09' }))
  equal(later.fresh, false)
  equal(later.profile.firstVisit, '2026-12-08')
})

test('every change is written at once and read back by the next start', () => {
  const save = createSave(options())
  save.updateSettings({ music: false, language: 'cs' })
  save.addCoins(30)
  save.addCoins(-5)
  save.setGameData({ moves: 7 })

  const again = createSave(options())
  deepStrictEqual(again.profile.settings, { music: false, effects: true, vibration: true, language: 'cs' })
  equal(again.profile.coins, 25)
  deepStrictEqual(again.profile.game, { moves: 7 })
  deepStrictEqual(stored(local), again.profile)
})

test('a win keeps the most stars and the better score and unlocks the next level up to the level count', () => {
  const lower = createSave(options({ levelCount: 3 }))
  lower.recordWin({ level: 1, stars: 2, score: 20 })
  deepStrictEqual(lower.profile.results[1], { stars: 2, best: 20 })
  equal(lower.profile.unlockedLevel, 2)
  lower.recordWin({ level: 1, stars: 3, score: 25 })
  lower.recordWin({ level: 1, stars: 1, score: 15 })
  deepStrictEqual(lower.profile.results[1], { stars: 3, best: 15 })
  equal(lower.profile.unlockedLevel, 2, 'replaying a level does not unlock more')
  lower.recordWin({ level: 3, stars: 1, score: 9 })
  equal(lower.profile.unlockedLevel, 3, 'the last level unlocks nothing above the level count')

  local.entries.clear()
  const higher = createSave(options({ betterScore: 'higher' }))
  higher.recordWin({ level: 1, stars: 1, score: 100 })
  higher.recordWin({ level: 1, stars: 1, score: 80 })
  deepStrictEqual(higher.profile.results[1], { stars: 1, best: 100 })
})

test('a stored unlocked level above the level count is lowered when read', () => {
  local.setItem(key, JSON.stringify({ ...createSave(options()).profile, unlockedLevel: 50 }))
  equal(createSave(options({ levelCount: 12 })).profile.unlockedLevel, 12)
})

test('after an update raises the level count, the level after the last won one is unlocked', () => {
  const before = createSave(options({ levelCount: 3 }))
  before.recordWin({ level: 3, stars: 2, score: 5 })
  equal(before.profile.unlockedLevel, 3)

  const updated = createSave(options({ levelCount: 5 }))
  equal(updated.profile.unlockedLevel, 4)
  equal(createSave(options({ levelCount: 2 })).profile.unlockedLevel, 2, 'still capped by the current level count')
})

test('a change in one tab keeps what another tab saved meanwhile', () => {
  const first = createSave(options())
  const second = createSave(options())

  first.recordWin({ level: 1, stars: 3, score: 4 })
  second.updateSettings({ music: false })
  second.addCoins(5)
  first.addCoins(2)

  const saved = createSave(options()).profile
  deepStrictEqual(saved.results[1], { stars: 3, best: 4 })
  equal(saved.unlockedLevel, 2)
  equal(saved.settings.music, false)
  equal(saved.coins, 7)
  deepStrictEqual(second.profile.results, saved.results, 'a change also brings the other tab up to date')
})

test('the daily reward cannot be claimed twice in two tabs', () => {
  const first = createSave(options())
  const second = createSave(options())
  equal(first.claimDaily('2026-12-08', 1), dailyRewardCoins[0])
  equal(second.claimDaily('2026-12-08', 1), 0)
  equal(createSave(options()).profile.coins, dailyRewardCoins[0])
})

test('a tab stops writing once a newer build in another tab saved the profile', () => {
  const save = createSave(options())
  const newer = JSON.stringify({ version: profileVersion + 1, coins: 999 })
  local.setItem(key, newer)
  save.addCoins(3)

  equal(save.persistent, false)
  equal(save.profile.coins, 3)
  equal(local.entries.get(key), newer)
})

test('corrupted JSON gives the default profile, not fresh, and is replaced by the next change', () => {
  local.setItem(key, '{"version":1,"coins":')
  const save = createSave(options())

  equal(save.fresh, false)
  equal(save.persistent, true)
  equal(save.profile.coins, 0)
  equal(save.profile.firstVisit, undefined, 'not a first visit: a profile existed')
  save.addCoins(5)
  equal(stored(local).coins, 5)
})

test('invalid parts are replaced by defaults while valid parts stay', () => {
  local.setItem(key, JSON.stringify({
    version: 1,
    settings: { music: false, effects: 'yes', vibration: false, language: 'de' },
    results: { 1: { stars: 3, best: 12 }, 2: { stars: 4, best: 1 }, x: { stars: 1, best: 1 }, 3: { stars: 1, best: 'a' } },
    unlockedLevel: 'two',
    coins: -4,
    daily: { date: '2026-02-30', day: 1 },
    firstVisit: '2026-12-01',
    game: { moves: 'many' },
  }))
  const save = createSave(options())

  deepStrictEqual(save.profile, {
    version: profileVersion,
    settings: { music: false, effects: true, vibration: false },
    results: { 1: { stars: 3, best: 12 } },
    unlockedLevel: 2,
    coins: 0,
    firstVisit: '2026-12-01',
    game: { moves: 0 },
  })

  for (const shape of ['[]', 'null', '"text"', '{"version":"1"}']) {
    local.setItem(key, shape)
    deepStrictEqual(createSave(options()).profile.results, {})
  }
})

test('the game part goes through the codec, also when the stored part is missing', () => {
  const seen: unknown[] = []
  const watching: GameDataCodec<GameData> = { ...codec, parse: (value) => (seen.push(value), codec.parse(value)) }
  local.setItem(key, JSON.stringify({ version: 1, game: { moves: 4 } }))
  deepStrictEqual(createSave(options({ codec: watching })).profile.game, { moves: 4 })
  local.setItem(key, JSON.stringify({ version: 1 }))
  deepStrictEqual(createSave(options({ codec: watching })).profile.game, { moves: 0 })
  deepStrictEqual(seen, [{ moves: 4 }, undefined])
})

test('a profile of a newer version is neither read nor overwritten', () => {
  const newer = JSON.stringify({ version: profileVersion + 1, coins: 999, unlockedLevel: 9 })
  local.setItem(key, newer)
  const save = createSave(options())

  equal(save.fresh, false)
  equal(save.persistent, false)
  equal(save.profile.coins, 0)
  save.addCoins(10)
  save.recordWin({ level: 1, stars: 3, score: 1 })
  equal(save.profile.coins, 10, 'changes live in memory')
  equal(local.entries.get(key), newer)
})

test('blocked storage gives a profile in memory that never writes', () => {
  localBlocked = true
  const save = createSave(options())

  equal(save.persistent, false)
  equal(save.fresh, true)
  save.addCoins(10)
  save.updateSettings({ effects: false })
  equal(save.profile.coins, 10)
  equal(save.profile.settings.effects, false)

  localBlocked = false
  local.setItem(key, JSON.stringify({ version: 1, coins: 3 }))
  local.failReads = true
  const unreadable = createSave(options())
  unreadable.addCoins(1)
  local.failReads = false
  equal(stored(local).coins, 3, 'a profile that could not be read is not overwritten')
})

test('full storage keeps changes in memory and marks the save not persistent until a write succeeds', () => {
  const save = createSave(options())
  local.failWrites = true
  save.addCoins(10)
  equal(save.persistent, false)
  equal(save.profile.coins, 10)
  equal(stored(local).coins, 0)

  local.failWrites = false
  save.addCoins(1)
  equal(save.persistent, true)
  equal(stored(local).coins, 11)
})

test('a first start on full storage is not persistent', () => {
  local.failWrites = true
  const save = createSave(options())
  equal(save.fresh, true)
  equal(save.persistent, false)
})

test('the daily row offers day 1, then the next day after yesterday, wraps after day 7 and restarts after a gap', () => {
  const save = createSave(options())

  deepStrictEqual(save.dailyOffer('2026-12-08'), { day: 1, coins: dailyRewardCoins[0], claimable: true })
  equal(save.claimDaily('2026-12-08', 1), dailyRewardCoins[0])
  equal(save.claimDaily('2026-12-08', 1), 0, 'a second claim on the same day pays nothing')
  deepStrictEqual(save.dailyOffer('2026-12-08'), { day: 1, coins: dailyRewardCoins[0], claimable: false })
  deepStrictEqual(save.dailyOffer('2026-12-07'), { day: 1, coins: dailyRewardCoins[0], claimable: false }, 'clock turned back')

  const dates = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14']
  dates.forEach((date, index) => {
    deepStrictEqual(save.dailyOffer(date), { day: index + 2, coins: dailyRewardCoins[index + 1], claimable: true })
    save.claimDaily(date, 1)
  })
  equal(save.profile.daily?.day, 7)
  equal(save.dailyOffer('2026-12-15').day, 1, 'after day 7 the row starts again')
  equal(save.claimDaily('2026-12-15', 2), dailyRewardCoins[0] * 2, 'doubled after a rewarded ad')
  equal(save.dailyOffer('2026-12-17').day, 1, 'a missed day restarts the row')

  const expected = dailyRewardCoins.reduce((sum, coins) => sum + coins, 0) + dailyRewardCoins[0] * 2
  equal(save.profile.coins, expected)
  deepStrictEqual(createSave(options()).profile.daily, { date: '2026-12-15', day: 1 })
})

test('the daily row counts yesterday across month and year ends', () => {
  local.setItem(key, JSON.stringify({ version: 1, daily: { date: '2026-12-31', day: 3 } }))
  equal(createSave(options()).dailyOffer('2027-01-01').day, 4)
  local.setItem(key, JSON.stringify({ version: 1, daily: { date: '2028-02-28', day: 3 } }))
  equal(createSave(options()).dailyOffer('2028-02-29').day, 4)
})

test('with a portal store the profile lives there and localStorage stays untouched', () => {
  const portal = new MemoryStore()
  const save = createSave(options({ portalStore: portal }))
  save.addCoins(10)

  equal(save.fresh, true)
  equal(stored(portal).coins, 10)
  equal(local.entries.size, 0)
})

test('a local profile moves to an empty portal store once and stays unchanged in localStorage', () => {
  const localProfile = JSON.stringify({ version: 1, coins: 40, unlockedLevel: 3 })
  local.setItem(key, localProfile)
  const portal = new MemoryStore()

  const save = createSave(options({ portalStore: portal }))
  equal(save.fresh, false)
  equal(save.profile.coins, 40)
  equal(portal.entries.get(key), localProfile)
  save.addCoins(5)

  createSave(options({ portalStore: portal }))
  equal(stored(portal).coins, 45, 'a portal store with a profile is never overwritten from localStorage')
  equal(local.entries.get(key), localProfile)
})

test('a move cut short is repeated on the next start, and the game keeps localStorage meanwhile', () => {
  local.setItem(key, JSON.stringify({ version: 1, coins: 40 }))
  const portal = new MemoryStore()
  portal.failWrites = true

  const interrupted = createSave(options({ portalStore: portal }))
  equal(interrupted.profile.coins, 40)
  equal(interrupted.persistent, true)
  interrupted.addCoins(2)
  equal(portal.entries.size, 0)
  equal(stored(local).coins, 42)

  portal.failWrites = false
  const repeated = createSave(options({ portalStore: portal }))
  equal(repeated.profile.coins, 42)
  equal(stored(portal).coins, 42)
})

test('a portal store that cannot be read falls back to localStorage', () => {
  local.setItem(key, JSON.stringify({ version: 1, coins: 8 }))
  const portal = new MemoryStore()
  portal.failReads = true

  const save = createSave(options({ portalStore: portal }))
  equal(save.profile.coins, 8)
  ok(save.persistent)
})

test('with blocked localStorage an empty portal store starts fresh', () => {
  localBlocked = true
  const portal = new MemoryStore()
  const save = createSave(options({ portalStore: portal }))

  equal(save.fresh, true)
  equal(save.persistent, true)
  equal(portal.writes, 1)
})
