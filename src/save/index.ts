import type { KeyValueStore } from '../platform/contract.ts'
import { dailyRewardCoins } from './contract.ts'
import type { DailyOffer, LocalDate, Profile, SaveOptions, SaveService } from './contract.ts'
import { defaultProfile, profileKey, readProfile } from './profile.ts'
import type { StoredProfile } from './profile.ts'

// Even reading `window.localStorage` throws where storage is blocked (a portal iframe), so it is opened inside each
// call and the error reaches the caller there.
const localStore: KeyValueStore = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
}

/**
 * Chooses where the profile lives. A profile saved before the portal store existed moves there once, while the portal
 * store holds none; a copy that fails is retried on the next start and the game meanwhile keeps localStorage, which
 * the move never changes.
 */
function chooseStore(portalStore: KeyValueStore | undefined): KeyValueStore {
  if (!portalStore) return localStore
  try {
    if (portalStore.getItem(profileKey) === null) {
      const local = readLocalProfile()
      if (local !== null) portalStore.setItem(profileKey, local)
    }
    return portalStore
  } catch {
    return localStore
  }
}

function readLocalProfile(): string | null {
  try {
    return localStore.getItem(profileKey)
  } catch {
    // Blocked local storage has nothing to move.
    return null
  }
}

function previousDate(date: LocalDate): LocalDate {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10)
}

export function createSave<GameData>(options: SaveOptions<GameData>): SaveService<GameData> {
  const store = chooseStore(options.portalStore)
  let stored: StoredProfile<GameData> | undefined
  try {
    stored = readProfile(store, options)
  } catch {
    // Blocked storage: nothing could be read, so nothing may be written over a profile that may still be there.
    stored = undefined
  }

  let profile = stored?.kind === 'found' ? stored.profile : defaultProfile(options.codec, options.today)
  // Only a store that could be read and holds no newer profile is ever written.
  let writable = stored !== undefined && stored.kind !== 'newer'
  let persistent = writable

  function save(next: Profile<GameData>): void {
    profile = next
    if (!writable) return
    try {
      store.setItem(profileKey, JSON.stringify(next))
      persistent = true
    } catch {
      persistent = false
    }
  }

  /**
   * Another tab of the same game writes to the same store, so every change starts from the stored profile rather
   * than from this tab's copy. After a failed write the store lacks this tab's last changes, so the copy in memory
   * stays the base until a write succeeds again.
   */
  function refresh(): void {
    if (!writable || !persistent) return
    let latest: StoredProfile<GameData>
    try {
      latest = readProfile(store, options)
    } catch {
      // Storage blocked since the start: keep the copy in memory, the next write reports `persistent`.
      return
    }
    if (latest.kind === 'found') profile = latest.profile
    else if (latest.kind === 'newer') {
      // A newer build in another tab took over the profile; this one must not overwrite it.
      writable = false
      persistent = false
    }
  }

  // A fresh profile is written at once, so `firstVisit` stays the day of the very first start.
  if (stored?.kind === 'missing') save(profile)

  function dailyOffer(today: LocalDate): DailyOffer {
    const last = profile.daily
    let day = 1
    let claimable = true
    // A claim dated today or later (the clock was turned back) counts as today's.
    if (last && last.date >= today) {
      day = last.day
      claimable = false
    } else if (last && last.date === previousDate(today)) {
      day = (last.day % dailyRewardCoins.length) + 1
    }
    return { day, coins: dailyRewardCoins[day - 1], claimable }
  }

  return {
    get profile() {
      return profile
    },
    get persistent() {
      return persistent
    },
    fresh: stored === undefined || stored.kind === 'missing',

    updateSettings(change) {
      refresh()
      save({ ...profile, settings: { ...profile.settings, ...change } })
    },

    recordWin({ level, stars, score }) {
      refresh()
      const previous = profile.results[level]
      const better = options.betterScore === 'lower' ? Math.min : Math.max
      const record = previous
        ? { stars: Math.max(stars, previous.stars) as typeof stars, best: better(score, previous.best) }
        : { stars, best: score }
      save({
        ...profile,
        results: { ...profile.results, [level]: record },
        unlockedLevel: Math.min(options.levelCount, Math.max(profile.unlockedLevel, level + 1)),
      })
    },

    addCoins(amount) {
      refresh()
      save({ ...profile, coins: profile.coins + amount })
    },

    dailyOffer,

    claimDaily(today, multiplier) {
      refresh()
      const offer = dailyOffer(today)
      if (!offer.claimable) return 0
      const coins = offer.coins * multiplier
      save({ ...profile, coins: profile.coins + coins, daily: { date: today, day: offer.day } })
      return coins
    },

    setGameData(data) {
      refresh()
      save({ ...profile, game: data })
    },
  }
}
