// Breadth-first search over the whole reachable state graph of a `Puzzle`. Solved states end the level, so the search
// never leaves them. Knowing the whole graph gives the shortest solution and the difficulty metrics at once.

import type { Puzzle, SolveOptions, SolveResult } from './contract.ts'

export function solve<State, Move>(puzzle: Puzzle<State, Move>, { maxStates }: SolveOptions): SolveResult<Move> {
  const ids = new Map([[puzzle.key(puzzle.start), 0]])
  const states = [puzzle.start]
  const distance = [0]
  // Shortest paths from the start to each state.
  const paths = [1]
  // How the search first reached each state; the start has no arrival.
  const arrival: ({ from: number; move: Move } | undefined)[] = [undefined]
  const predecessors: number[][] = [[]]
  const offered = [0]
  const solved: number[] = []

  for (let current = 0; current < states.length; current++) {
    const state = states[current]
    if (puzzle.isSolved(state)) {
      solved.push(current)
      continue
    }
    const moves = puzzle.moves(state)
    offered[current] = moves.length
    for (const move of moves) {
      const next = puzzle.apply(state, move)
      const key = puzzle.key(next)
      let id = ids.get(key)
      if (id === undefined) {
        if (states.length === maxStates) return { kind: 'limit', states: states.length }
        id = states.length
        ids.set(key, id)
        states.push(next)
        distance.push(distance[current] + 1)
        paths.push(0)
        arrival.push({ from: current, move })
        predecessors.push([])
        offered.push(0)
      }
      if (distance[id] === distance[current] + 1) paths[id] += paths[current]
      predecessors[id].push(current)
    }
  }

  if (solved.length === 0) return { kind: 'unsolvable', states: states.length }

  // `solved` is in breadth-first order, so the first entry is a nearest solved state.
  const goal = solved[0]
  const solutionLength = distance[goal]
  const shortestSolutions = solved
    .filter((id) => distance[id] === solutionLength)
    .reduce((sum, id) => sum + paths[id], 0)

  const solution: Move[] = []
  let branchingSum = 0
  for (let step = arrival[goal]; step; step = arrival[step.from]) {
    solution.push(step.move)
    branchingSum += offered[step.from]
  }
  solution.reverse()

  const alive = new Set(solved)
  const pending = [...solved]
  for (let id = pending.pop(); id !== undefined; id = pending.pop()) {
    for (const predecessor of predecessors[id]) {
      if (alive.has(predecessor)) continue
      alive.add(predecessor)
      pending.push(predecessor)
    }
  }

  return {
    kind: 'solved',
    solution,
    metrics: {
      solutionLength,
      shortestSolutions,
      states: states.length,
      deadEndShare: (states.length - alive.size) / states.length,
      branching: solutionLength === 0 ? 0 : branchingSum / solutionLength,
    },
  }
}
