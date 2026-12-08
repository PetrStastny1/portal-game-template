// Draws the demo board into a 2D canvas context. The layout is exported for the e2e tests, which click on cells.

import type { Viewport } from '../game/contract.ts'
import type { Board, State } from './rules.ts'

export const palette = {
  background: '#f5f5f7',
  floor: '#ffffff',
  wall: '#c7c7cc',
  goal: '#34c759',
  gate: '#ff9f0a',
  puck: '#0071e3',
  won: '#34c759',
} as const

export interface Layout {
  /** CSS pixels from the canvas's top left corner to the board's. */
  left: number
  top: number
  cell: number
}

/** The board is centred with half a cell of margin, so a tap just outside it still has room on the canvas. */
export function layout(viewport: Pick<Viewport, 'width' | 'height'>, size: number): Layout {
  const cell = Math.min(viewport.width, viewport.height) / (size + 1)
  return { left: (viewport.width - cell * size) / 2, top: (viewport.height - cell * size) / 2, cell }
}

/** Centre of a cell in CSS pixels; `row` and `column` are fractional while the puck slides. */
export function cellCentre({ left, top, cell }: Layout, row: number, column: number) {
  return { x: left + (column + 0.5) * cell, y: top + (row + 0.5) * cell }
}

export interface Scene {
  board: Board
  state: State
  /** The puck's position in cells, fractional during a slide. */
  puck: { row: number; column: number }
  won: boolean
}

export function drawScene(context: CanvasRenderingContext2D, viewport: Viewport, scene: Scene | undefined) {
  context.setTransform(viewport.pixelRatio, 0, 0, viewport.pixelRatio, 0, 0)
  context.fillStyle = palette.background
  context.fillRect(0, 0, viewport.width, viewport.height)
  if (!scene) return

  const { board, state } = scene
  const area = layout(viewport, board.size)
  const { cell } = area
  const gap = cell * 0.06
  for (let index = 0; index < board.tiles.length; index++) {
    const tile = board.tiles[index]
    const x = area.left + (index % board.size) * cell
    const y = area.top + Math.floor(index / board.size) * cell
    context.fillStyle = tile === '#' ? palette.wall : palette.floor
    roundedSquare(context, x + gap, y + gap, cell - 2 * gap, cell * 0.12)
    context.fill()
    if (tile === 'G') {
      context.strokeStyle = palette.goal
      context.lineWidth = cell * 0.08
      roundedSquare(context, x + cell * 0.22, y + cell * 0.22, cell * 0.56, cell * 0.1)
      context.stroke()
    } else if (tile === 'B') {
      context.fillStyle = palette.gate
      context.beginPath()
      context.arc(x + cell / 2, y + cell / 2, cell * 0.16, 0, Math.PI * 2)
      context.fill()
    } else if (tile === 'D') {
      context.strokeStyle = palette.gate
      context.fillStyle = palette.gate
      context.lineWidth = cell * 0.06
      roundedSquare(context, x + cell * 0.18, y + cell * 0.18, cell * 0.64, cell * 0.08)
      if (state.doorsOpen) context.stroke()
      else context.fill()
    }
  }

  const centre = cellCentre(area, scene.puck.row, scene.puck.column)
  context.fillStyle = scene.won ? palette.won : palette.puck
  context.beginPath()
  context.arc(centre.x, centre.y, cell * 0.32, 0, Math.PI * 2)
  context.fill()
}

function roundedSquare(context: CanvasRenderingContext2D, x: number, y: number, side: number, radius: number) {
  context.beginPath()
  context.roundRect(x, y, side, side, radius)
}
