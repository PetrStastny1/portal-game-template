// Checks a game's delivered levels (`levels.json`) against its rules, see docs/plan/API.md, "Nástroje úrovní".

import { isDeepStrictEqual } from 'node:util'
import type { DeliveredLevel, LevelGame } from './contract.ts'
import { solve } from './solve.ts'

export interface VerifyOptions {
  /** `GameDefinition.levelCount` of the game. */
  levelCount: number
  maxStates: number
}

/** Returns every problem found, one sentence each; an empty list means the file is fine. */
export function verifyDelivered<Level, State, Move>(
  game: LevelGame<Level, State, Move>,
  delivered: readonly DeliveredLevel<Level, Move>[],
  { levelCount, maxStates }: VerifyOptions,
): string[] {
  const problems: string[] = []
  if (delivered.length !== levelCount) {
    problems.push(`The file has ${delivered.length} levels, the game shows ${levelCount}`)
  }

  const fingerprints = new Map<string, number>()
  const introduced = new Set<string>()
  delivered.forEach((entry, index) => {
    const report = (problem: string) => problems.push(`Level ${index + 1}: ${problem}`)
    if (entry.number !== index + 1) report(`numbered ${entry.number}`)

    const puzzle = game.puzzle(entry.level)
    let state = puzzle.start
    entry.solution.forEach((move, step) => {
      const offered = puzzle.moves(state).some((candidate) => isDeepStrictEqual(candidate, move))
      if (!offered) report(`move ${step + 1} of the solution is not allowed`)
      state = puzzle.apply(state, move)
    })
    if (!puzzle.isSolved(state)) report('the stored solution does not solve it')

    const result = solve(puzzle, { maxStates })
    if (result.kind !== 'solved') {
      report(`the solver finds no solution (${result.kind} after ${result.states} states)`)
    } else if (!isDeepStrictEqual(result.metrics, entry.metrics)) {
      report(`stored metrics ${JSON.stringify(entry.metrics)} differ from ${JSON.stringify(result.metrics)}`)
    }
    if (entry.solution.length !== entry.metrics.solutionLength) {
      report(`the solution has ${entry.solution.length} moves, the shortest has ${entry.metrics.solutionLength}`)
    }

    if (!isDeepStrictEqual(entry.elements, game.elements(entry.level))) report('stored elements differ')
    if (entry.fingerprint !== game.fingerprint(entry.level)) report('stored fingerprint differs')
    const twin = fingerprints.get(entry.fingerprint)
    if (twin !== undefined) report(`the same puzzle as level ${twin}`)
    else fingerprints.set(entry.fingerprint, index + 1)

    const fresh = entry.elements.filter((element) => !introduced.has(element))
    for (const element of fresh) introduced.add(element)
    if (fresh.length > 1) report(`introduces ${fresh.length} elements at once: ${fresh.join(', ')}`)
    const expected = fresh.length === 1 ? fresh[0] : undefined
    if (entry.introduces !== expected) report(`introduces ${entry.introduces ?? 'nothing'}, expected ${expected ?? 'nothing'}`)
  })
  return problems
}
