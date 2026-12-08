// Contract of the level tools: the generic solver, generator, verification and difficulty ordering work on any game
// that implements `LevelGame`. Described in docs/plan/API.md, "Nástroje úrovní". Owned by WP1.
//
// Everything here is pure: no DOM, no clock, no Math.random(). Randomness comes in as a seeded `Random`, so the same
// seed always yields the same levels.

/** A seeded source of numbers in [0, 1). */
export type Random = () => number

/** The rules of one level as a state graph. */
export interface Puzzle<State, Move> {
  readonly start: State
  /** Moves that change the state; an empty list means the player is stuck. */
  moves(state: State): readonly Move[]
  /** Returns the next state and leaves `state` unchanged. */
  apply(state: State, move: Move): State
  isSolved(state: State): boolean
  /** Equal keys exactly for states the search may treat as the same. */
  key(state: State): string
}

/** Measured by the solver over the whole reachable state graph. */
export interface DifficultyMetrics {
  /** Moves of the shortest solution. */
  solutionLength: number
  /** Distinct shortest solutions; fewer means harder to stumble into. */
  shortestSolutions: number
  /** Reachable states. */
  states: number
  /** Share of reachable states from which no solution exists, 0–1. */
  deadEndShare: number
  /** Average number of moves offered in the states along the first shortest solution. */
  branching: number
}

export type SolveResult<Move> =
  | { kind: 'solved'; solution: readonly Move[]; metrics: DifficultyMetrics }
  | { kind: 'unsolvable'; states: number }
  /** The search stopped at `maxStates`; the level is rejected rather than guessed. */
  | { kind: 'limit'; states: number }

export interface SolveOptions {
  maxStates: number
}

/** What a game supplies so the generic tools can work on its levels. */
export interface LevelGame<Level, State, Move> {
  puzzle(level: Level): Puzzle<State, Move>
  /** The mechanics the level uses (for example `gate`, `ice`); the plan introduces them one at a time. */
  elements(level: Level): readonly string[]
  /** Equal for levels that are the same puzzle (mirrored, rotated, recoloured), so the campaign never repeats one. */
  fingerprint(level: Level): string
  /** A random candidate that uses exactly `elements`; the generator solves, measures and filters it afterwards. */
  candidate(random: Random, elements: readonly string[]): Level
  /** Optional: one number, higher is harder. Without it the tools use their default weighting of the metrics. */
  difficulty?(metrics: DifficultyMetrics): number
}

/** A solved, measured level ready for ordering. */
export interface LevelDescription<Level> {
  level: Level
  elements: readonly string[]
  fingerprint: string
  metrics: DifficultyMetrics
  difficulty: number
}

/** The order in which mechanics enter the campaign and how long each one is practised before the next. */
export interface ElementPlan {
  /** Elements in order of introduction; the levels before the first one use none. */
  order: readonly string[]
  /** Levels after an introduction that use no newer element. */
  practiceLevels: number
}

/** One position of the ordered campaign. */
export interface CampaignLevel<Level> {
  /** Position in the campaign, from 1. */
  number: number
  description: LevelDescription<Level>
  /** Set on the first level that uses this element; the game may teach it there. */
  introduces?: string
}

/**
 * One entry of a game's delivered levels, `src/<game>/levels/levels.json` (an array of these in campaign order). The
 * `levels:*` tools write it; the game imports the JSON and plays `solution` in `playSolution` without running the
 * solver. `Level` and `Move` must survive `JSON.stringify` unchanged. `levels:verify` checks every entry, see
 * docs/plan/API.md, "Nástroje úrovní".
 */
export interface DeliveredLevel<Level, Move> {
  /** Position in the campaign, from 1, equal to the array index + 1. */
  number: number
  level: Level
  /** A shortest solution from `puzzle(level).start`. */
  solution: readonly Move[]
  elements: readonly string[]
  /** Set on the first level that uses this element, as in `CampaignLevel`. */
  introduces?: string
  fingerprint: string
  metrics: DifficultyMetrics
}
