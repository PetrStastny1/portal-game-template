import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Puzzle } from './contract.ts'
import { solve } from './solve.ts'

/** A puzzle given as a graph: each state lists the states its moves lead to, the move is the target's name. */
function graph(edges: Record<string, readonly string[]>, start: string, solved: readonly string[]): Puzzle<string, string> {
  return {
    start,
    moves: (state) => edges[state] ?? [],
    apply: (_state, move) => move,
    isSolved: (state) => solved.includes(state),
    key: (state) => state,
  }
}

// a → b → d (solved), a → c → d, a → e → f with no way on: two shortest solutions, two dead ends.
const small = graph({ a: ['b', 'c', 'e'], b: ['d'], c: ['d', 'a'], e: ['f'], d: ['g'] }, 'a', ['d'])

test('finds a shortest solution and measures the whole reachable graph', () => {
  assert.deepEqual(solve(small, { maxStates: 100 }), {
    kind: 'solved',
    solution: ['b', 'd'],
    metrics: {
      solutionLength: 2,
      shortestSolutions: 2,
      // a, b, c, e, d, f; g lies behind the solved state d and is never reached.
      states: 6,
      deadEndShare: 2 / 6,
      // a offers 3 moves, b offers 1.
      branching: 2,
    },
  })
})

test('counts every shortest path, also through a shared middle state', () => {
  const diamond = graph({ s: ['l', 'r'], l: ['m'], r: ['m'], m: ['x', 'y'], x: ['t'], y: ['t'] }, 's', ['t'])
  const result = solve(diamond, { maxStates: 100 })
  assert.equal(result.kind, 'solved')
  assert.equal(result.kind === 'solved' && result.metrics.shortestSolutions, 4)
})

test('reports a level without a solution as unsolvable with the states it reached', () => {
  assert.deepEqual(solve(graph({ a: ['b'], b: ['a', 'c'] }, 'a', ['z']), { maxStates: 100 }), {
    kind: 'unsolvable',
    states: 3,
  })
})

test('stops at the state limit instead of guessing', () => {
  assert.deepEqual(solve(small, { maxStates: 5 }), { kind: 'limit', states: 5 })
  assert.equal(solve(small, { maxStates: 6 }).kind, 'solved')
})

test('a start that is already solved needs no moves', () => {
  const result = solve(graph({ a: ['b'] }, 'a', ['a']), { maxStates: 10 })
  assert.deepEqual(result, {
    kind: 'solved',
    solution: [],
    metrics: { solutionLength: 0, shortestSolutions: 1, states: 1, deadEndShare: 0, branching: 0 },
  })
})
