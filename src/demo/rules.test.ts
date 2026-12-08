import assert from 'node:assert/strict'
import { test } from 'node:test'
import { solve } from '../../tools/levels/solve.ts'
import { demoLevelGame } from './levels/campaign.ts'
import { isStuck, move, puzzle, readBoard } from './rules.ts'
import type { Level } from './rules.ts'

const at = (level: Level, row: number, column: number) => row * level.rows.length + column

test('the puck slides until a wall or the edge stops it', () => {
  const level = { rows: ['S..#', '....', '....', '...G'] }
  const board = readBoard(level)
  const start = { cell: board.start, doorsOpen: false }
  assert.equal(move(board, start, 'right').cell, at(level, 0, 2))
  assert.equal(move(board, start, 'down').cell, at(level, 3, 0))
  assert.equal(move(board, start, 'up'), start, 'a blocked move keeps the very same state')
})

test('the goal and the button stop the puck; the button toggles every door', () => {
  const level = { rows: ['SB.D.G', '......', '......', '......', '......', '......'] }
  const rules = puzzle(level)
  const pressed = rules.apply(rules.start, 'right')
  assert.deepEqual(pressed, { cell: at(level, 0, 1), doorsOpen: true })
  // The open door lets the puck through to the goal, where it stops before the edge.
  const won = rules.apply(pressed, 'right')
  assert.equal(won.cell, at(level, 0, 5))
  assert.ok(rules.isSolved(won))
  // Without the button the closed door blocks the way.
  assert.equal(rules.apply({ cell: at(level, 0, 2), doorsOpen: false }, 'right').cell, at(level, 0, 2))
  assert.deepEqual(rules.moves({ cell: at(level, 0, 2), doorsOpen: false }), ['down', 'left'])
})

test('the puck is stuck on a walled-in button once the door behind it is closed', () => {
  const level = { rows: ['.DB', '###', 'S.G'] }
  const board = readBoard(level)
  // Coming from the left through the open door presses the button, which closes the door behind the puck.
  const pressed = move(board, { cell: at(level, 0, 0), doorsOpen: true }, 'right')
  assert.deepEqual(pressed, { cell: at(level, 0, 2), doorsOpen: false })
  assert.ok(isStuck(board, pressed))
  assert.ok(!isStuck(board, { ...pressed, doorsOpen: true }))
})

test('the solver finds the button route through the door', () => {
  const result = solve(puzzle({ rows: ['S.B#', '.###', 'D###', 'G###'] }), { maxStates: 100 })
  assert.equal(result.kind, 'solved')
  assert.deepEqual(result.kind === 'solved' && result.solution, ['right', 'left', 'down'])
})

test('a turned or mirrored board has the same fingerprint, a different one does not', () => {
  const level = { rows: ['S.#', '...', 'B.G'] }
  const turned = { rows: ['B.S', '...', 'G.#'] }
  const mirrored = { rows: ['#.S', '...', 'G.B'] }
  const other = { rows: ['S.#', '..B', '..G'] }
  assert.equal(demoLevelGame.fingerprint(turned), demoLevelGame.fingerprint(level))
  assert.equal(demoLevelGame.fingerprint(mirrored), demoLevelGame.fingerprint(level))
  assert.notEqual(demoLevelGame.fingerprint(other), demoLevelGame.fingerprint(level))
})

test('candidates use exactly the requested elements and survive JSON', () => {
  let seed = 0.5
  const random = () => (seed = (seed * 9301 + 0.49297) % 1)
  for (const elements of [[], ['gate']]) {
    for (let index = 0; index < 20; index++) {
      const level = demoLevelGame.candidate(random, elements)
      assert.deepEqual(demoLevelGame.elements(level), elements)
      assert.deepEqual(JSON.parse(JSON.stringify(level)), level)
      const tiles = level.rows.join('')
      assert.ok(level.rows.every((row) => row.length === level.rows.length))
      assert.equal(tiles.split('S').length - 1, 1)
      assert.equal(tiles.split('G').length - 1, 1)
    }
  }
})
