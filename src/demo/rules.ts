// Rules of the demo puzzle, shared by the game and the level tools. Pure: no DOM, clock or randomness.
//
// A puck slides on a square board until something stops it: the board edge, a wall, a closed door, the goal or a
// button. Stopping on the button toggles every door. The level is won when the puck stops on the goal.

import type { Puzzle } from '../../tools/levels/contract.ts'

/**
 * One row per string, as many rows as columns: `#` wall, `.` floor, `S` start, `G` goal, `B` button, `D` door
 * (closed at the start).
 */
export interface Level {
  rows: readonly string[]
}

export type Move = 'up' | 'down' | 'left' | 'right'

export interface State {
  /** Index of the puck's cell, `row * size + column`. */
  cell: number
  doorsOpen: boolean
}

export interface Board {
  size: number
  /** All rows joined, indexed like `State.cell`. */
  tiles: string
  start: number
  goal: number
}

export const directions: readonly Move[] = ['up', 'down', 'left', 'right']

const steps: Record<Move, readonly [row: number, column: number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
}

export function readBoard(level: Level): Board {
  const tiles = level.rows.join('')
  return { size: level.rows.length, tiles, start: tiles.indexOf('S'), goal: tiles.indexOf('G') }
}

/** The cell where the puck stops; equal to `state.cell` when the move is blocked straight away. */
export function slide(board: Board, state: State, move: Move): number {
  const [rowStep, columnStep] = steps[move]
  let row = Math.floor(state.cell / board.size)
  let column = state.cell % board.size
  for (;;) {
    const nextRow = row + rowStep
    const nextColumn = column + columnStep
    if (nextRow < 0 || nextRow >= board.size || nextColumn < 0 || nextColumn >= board.size) break
    const tile = board.tiles[nextRow * board.size + nextColumn]
    if (tile === '#' || (tile === 'D' && !state.doorsOpen)) break
    row = nextRow
    column = nextColumn
    if (tile === 'G' || tile === 'B') break
  }
  return row * board.size + column
}

export function move(board: Board, state: State, direction: Move): State {
  const cell = slide(board, state, direction)
  if (cell === state.cell) return state
  return { cell, doorsOpen: board.tiles[cell] === 'B' ? !state.doorsOpen : state.doorsOpen }
}

/** No move is left: the puck stopped on the button and the doors closed behind it with walls on the other sides. */
export function isStuck(board: Board, state: State): boolean {
  return directions.every((direction) => slide(board, state, direction) === state.cell)
}

export function puzzle(level: Level): Puzzle<State, Move> {
  const board = readBoard(level)
  return {
    start: { cell: board.start, doorsOpen: false },
    moves: (state) => directions.filter((direction) => slide(board, state, direction) !== state.cell),
    apply: (state, direction) => move(board, state, direction),
    isSolved: (state) => state.cell === board.goal,
    key: (state) => `${state.cell}${state.doorsOpen ? '+' : '-'}`,
  }
}
