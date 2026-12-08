// How the level tools build the demo's campaign. Only the `levels:*` scripts and tests import this file; the game
// itself plays the finished levels.json.

import type { CampaignSettings } from '../../../tools/levels/campaign.ts'
import type { LevelGame, Random } from '../../../tools/levels/contract.ts'
import { solve } from '../../../tools/levels/solve.ts'
import { puzzle } from '../rules.ts'
import type { Level, Move, State } from '../rules.ts'

/** The eight ways to turn and mirror a square board; the moves turn with it, so the puzzle stays the same. */
const symmetries: readonly ((row: number, column: number, last: number) => readonly [number, number])[] = [
  (row, column) => [row, column],
  (row, column, last) => [column, last - row],
  (row, column, last) => [last - row, last - column],
  (row, column, last) => [last - column, row],
  (row, column, last) => [row, last - column],
  (row, column, last) => [last - row, column],
  (row, column) => [column, row],
  (row, column, last) => [last - column, last - row],
]

function fingerprint(level: Level): string {
  const size = level.rows.length
  return symmetries
    .map((place) => {
      const tiles = Array.from({ length: size * size }, () => '')
      level.rows.forEach((line, row) => {
        for (let column = 0; column < size; column++) {
          const [toRow, toColumn] = place(row, column, size - 1)
          tiles[toRow * size + toColumn] = line[column]
        }
      })
      return tiles.join('')
    })
    .sort()[0]
}

function candidate(random: Random, elements: readonly string[]): Level {
  const size = 5 + Math.floor(random() * 3)
  const wallShare = 0.1 + random() * 0.2
  const tiles = Array.from({ length: size * size }, (): string => (random() < wallShare ? '#' : '.'))
  const place = (tile: string) => {
    let cell: number
    do cell = Math.floor(random() * tiles.length)
    while ('SGBD'.includes(tiles[cell]))
    tiles[cell] = tile
  }
  place('S')
  place('G')
  if (elements.includes('gate')) {
    place('B')
    const doors = 1 + Math.floor(random() * 3)
    for (let door = 0; door < doors; door++) place('D')
  }
  return { rows: Array.from({ length: size }, (_, row) => tiles.slice(row * size, (row + 1) * size).join('')) }
}

const maxStates = 10_000

export const demoLevelGame: LevelGame<Level, State, Move> = {
  puzzle,
  elements: (level) => (level.rows.some((row) => row.includes('B')) ? ['gate'] : []),
  fingerprint,
  candidate,
}

/**
 * A gate level has to need its doors: with the doors walled up for good it must be unsolvable or take longer.
 * Otherwise the button would be just another stopper.
 */
function needsDoorsWhenPresent(level: Level, solution: readonly Move[]): boolean {
  if (!level.rows.some((row) => row.includes('D'))) return true
  const walledUp = solve(puzzle({ rows: level.rows.map((row) => row.replaceAll('D', '#')) }), { maxStates })
  return walledUp.kind !== 'solved' || walledUp.metrics.solutionLength > solution.length
}

export const demoCampaign: CampaignSettings<Level, State, Move> = {
  name: 'demo',
  game: demoLevelGame,
  file: new URL('./levels.json', import.meta.url),
  // The demo ships one level, the gate's introduction; tools/levels/campaign.test.ts builds 120 from the same game.
  count: 1,
  seed: 1,
  plan: { order: ['gate'], practiceLevels: 0 },
  levelsPerSet: 40,
  maxCandidates: 2000,
  maxStates,
  accept: needsDoorsWhenPresent,
}
