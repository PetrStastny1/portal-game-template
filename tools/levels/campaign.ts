// Orders generated levels into a campaign: a smooth difficulty curve, new elements one at a time at fixed positions.

import type {
  CampaignLevel,
  DeliveredLevel,
  ElementPlan,
  LevelDescription,
  LevelGame,
} from './contract.ts'
import { generateLevels, seededRandom } from './generate.ts'
import { solve } from './solve.ts'

/**
 * The campaign opens with `practiceLevels` levels without elements. Each element then enters at the next position
 * and is followed by `practiceLevels` levels without newer elements: with 20 practice levels the first element enters
 * at level 21, the second at level 42.
 */
export function introductionPositions(plan: ElementPlan): ReadonlyMap<string, number> {
  return new Map(plan.order.map((element, index) => [element, (index + 1) * (plan.practiceLevels + 1)]))
}

/** The element sets to generate for a plan: none, the first element, the first two, and so on. */
export function elementSets(plan: ElementPlan): string[][] {
  return [[], ...plan.order.map((_, index) => plan.order.slice(0, index + 1))]
}

/**
 * Picks `count` levels from `pool` and orders them. Position `n` aims at the pool's difficulty quantile
 * `(n - 1) / (count - 1)` and takes the closest unused level the plan allows there; an introduction position takes a
 * level with its new element, and the levels after it until the next introduction are no easier than it. Between two
 * introductions the levels then go from easier to harder, so the curve can only step back where a new element starts.
 */
export function orderCampaign<Level>(
  pool: readonly LevelDescription<Level>[],
  count: number,
  plan: ElementPlan,
): CampaignLevel<Level>[] {
  const introductions = introductionPositions(plan)
  const introducedAt = new Map(Array.from(introductions, ([element, position]) => [position, element]))
  const byDifficulty = [...pool].sort(
    (first, second) => first.difficulty - second.difficulty || first.fingerprint.localeCompare(second.fingerprint),
  )
  const target = (position: number) =>
    byDifficulty[count === 1 ? 0 : Math.round(((position - 1) / (count - 1)) * (byDifficulty.length - 1))].difficulty

  const used = new Set<LevelDescription<Level>>()
  const picks: LevelDescription<Level>[] = []
  let floor = -Infinity
  for (let position = 1; position <= count; position++) {
    const introduces = introducedAt.get(position)
    const allowed = (element: string) => (introductions.get(element) ?? Infinity) <= position
    let best: LevelDescription<Level> | undefined
    for (const description of byDifficulty) {
      if (used.has(description) || !description.elements.every(allowed)) continue
      if (introduces === undefined ? description.difficulty < floor : !description.elements.includes(introduces)) continue
      if (!best || Math.abs(description.difficulty - target(position)) < Math.abs(best.difficulty - target(position))) {
        best = description
      }
    }
    if (!best) {
      throw new Error(`No level left for position ${position}${introduces ? ` introducing ${introduces}` : ''}`)
    }
    used.add(best)
    picks.push(best)
    if (introduces !== undefined) floor = best.difficulty
  }

  const campaign: CampaignLevel<Level>[] = []
  let stage: LevelDescription<Level>[] = []
  const closeStage = () => {
    for (const description of stage.sort((first, second) => first.difficulty - second.difficulty)) {
      campaign.push({ number: campaign.length + 1, description })
    }
    stage = []
  }
  picks.forEach((description, index) => {
    const introduces = introducedAt.get(index + 1)
    if (introduces === undefined) {
      stage.push(description)
      return
    }
    closeStage()
    campaign.push({ number: index + 1, description, introduces })
  })
  closeStage()
  return campaign
}

/** The file format of `levels.json`. Solves each level again for its stored solution, which the game replays. */
export function deliverCampaign<Level, State, Move>(
  game: LevelGame<Level, State, Move>,
  campaign: readonly CampaignLevel<Level>[],
  maxStates: number,
): DeliveredLevel<Level, Move>[] {
  return campaign.map(({ number, description, introduces }) => {
    const result = solve(game.puzzle(description.level), { maxStates })
    if (result.kind !== 'solved') throw new Error(`Level ${number} is no longer solvable: ${result.kind}`)
    return {
      number,
      level: description.level,
      solution: result.solution,
      elements: description.elements,
      ...(introduces === undefined ? {} : { introduces }),
      fingerprint: description.fingerprint,
      metrics: result.metrics,
    }
  })
}

/** Everything the `levels:*` scripts need to build and check one game's campaign. */
export interface CampaignSettings<Level, State, Move> {
  /** Shown in script and test output. */
  name: string
  game: LevelGame<Level, State, Move>
  /** The `levels.json` the game imports. */
  file: URL
  /** Levels the campaign delivers. */
  count: number
  seed: number
  plan: ElementPlan
  /** Generated levels per element set of the plan; the ordering picks `count` of them. */
  levelsPerSet: number
  maxCandidates: number
  maxStates: number
  accept?(level: Level, solution: readonly Move[]): boolean
}

/** Generates, orders and delivers a whole campaign; the same settings always give the same levels. */
export function buildCampaign<Level, State, Move>(
  settings: CampaignSettings<Level, State, Move>,
): DeliveredLevel<Level, Move>[] {
  const pool = generateLevels(settings.game, {
    random: seededRandom(settings.seed),
    elementSets: elementSets(settings.plan),
    levelsPerSet: settings.levelsPerSet,
    maxStates: settings.maxStates,
    maxCandidates: settings.maxCandidates,
    accept: settings.accept,
  })
  return deliverCampaign(settings.game, orderCampaign(pool, settings.count, settings.plan), settings.maxStates)
}
