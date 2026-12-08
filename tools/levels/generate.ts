// Turns a game's random candidates into solved, measured and unique levels.

import type { DifficultyMetrics, LevelDescription, LevelGame, Random } from './contract.ts'
import { solve } from './solve.ts'

/** mulberry32: small, fast and the same on every machine, so a seed always yields the same levels. */
export function seededRandom(seed: number): Random {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(value ^ (value >>> 15), value | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }
}

/**
 * Used when the game has no `difficulty`. Longer solutions, a larger state graph, more dead ends and fewer ways to
 * the goal all make a level harder; the logarithms keep huge graphs from drowning out the solution length.
 */
export function defaultDifficulty(metrics: DifficultyMetrics): number {
  return (
    metrics.solutionLength * (1 + metrics.deadEndShare) +
    Math.log2(metrics.states) -
    Math.log2(metrics.shortestSolutions)
  )
}

export interface GenerateOptions<Level, Move> {
  random: Random
  /** Element sets to ask the game for, each `levelsPerSet` times. */
  elementSets: readonly (readonly string[])[]
  levelsPerSet: number
  maxStates: number
  /** Candidates tried per set before giving up. */
  maxCandidates: number
  /** Optional game rule on top of solvability, e.g. that the shortest solution really uses the new element. */
  accept?(level: Level, solution: readonly Move[]): boolean
}

/**
 * Asks the game for candidates, drops repeats by fingerprint, solves the rest and keeps the solvable ones. A level
 * that is already solved at the start or that hits `maxStates` is rejected, never guessed. Throws when a set cannot
 * be filled within `maxCandidates`, so a script never writes a short campaign silently.
 */
export function generateLevels<Level, State, Move>(
  game: LevelGame<Level, State, Move>,
  options: GenerateOptions<Level, Move>,
): LevelDescription<Level>[] {
  const seen = new Set<string>()
  const levels: LevelDescription<Level>[] = []
  for (const elements of options.elementSets) {
    let found = 0
    for (let tried = 0; found < options.levelsPerSet; tried++) {
      if (tried === options.maxCandidates) {
        throw new Error(
          `Only ${found} of ${options.levelsPerSet} levels with [${elements.join(', ')}] after ${tried} candidates`,
        )
      }
      const level = game.candidate(options.random, elements)
      const fingerprint = game.fingerprint(level)
      if (seen.has(fingerprint)) continue
      seen.add(fingerprint)
      const result = solve(game.puzzle(level), { maxStates: options.maxStates })
      if (result.kind !== 'solved' || result.metrics.solutionLength === 0) continue
      if (options.accept && !options.accept(level, result.solution)) continue
      levels.push({
        level,
        elements: game.elements(level),
        fingerprint,
        metrics: result.metrics,
        difficulty: game.difficulty?.(result.metrics) ?? defaultDifficulty(result.metrics),
      })
      found++
    }
  }
  return levels
}
