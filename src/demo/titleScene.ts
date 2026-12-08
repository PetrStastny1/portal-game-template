// The demo's title scene: pastel tiles of the game's own pieces drift up behind the title while the puck slides to and
// fro along the bottom. It shows how a game fills the template's title screen; the scene stays calm and light.

import type { TitleScene, Viewport } from '../game/contract.ts'
import { palette } from './board.ts'

const tintAlpha = 0.28
const drifters = [
  { colour: palette.puck, x: 0.12, phase: 0.1, speed: 0.012, size: 0.1 },
  { colour: palette.goal, x: 0.78, phase: 0.55, speed: 0.016, size: 0.12 },
  { colour: palette.gate, x: 0.3, phase: 0.8, speed: 0.01, size: 0.08 },
  { colour: palette.wall, x: 0.9, phase: 0.2, speed: 0.014, size: 0.09 },
  { colour: palette.puck, x: 0.62, phase: 0.95, speed: 0.011, size: 0.07 },
  { colour: palette.goal, x: 0.45, phase: 0.4, speed: 0.013, size: 0.06 },
] as const
const slideSeconds = 2.4

export function createDemoTitleScene(host: HTMLElement, services: { prefersReducedMotion(): boolean }): TitleScene {
  const canvas = document.createElement('canvas')
  canvas.style.display = 'block'
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  host.append(canvas)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D is not available')

  let viewport: Viewport = { width: 0, height: 0, pixelRatio: 1 }
  let seconds = 0
  let frame: number | undefined
  let lastTime: number | undefined

  const draw = () => {
    const { width, height, pixelRatio } = viewport
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    context.fillStyle = palette.background
    context.fillRect(0, 0, width, height)
    const unit = Math.min(width, height)
    context.globalAlpha = tintAlpha
    for (const { colour, x, phase, speed, size } of drifters) {
      // Travels from below the screen to above it and wraps; the tile turns slowly while it rises.
      const progress = (phase + seconds * speed) % 1
      const side = size * unit
      context.save()
      context.translate(x * width, height + side - progress * (height + 2 * side))
      context.rotate(progress * Math.PI)
      context.fillStyle = colour
      context.beginPath()
      context.roundRect(-side / 2, -side / 2, side, side, side * 0.2)
      context.fill()
      context.restore()
    }
    context.globalAlpha = 1
    // The puck slides along a row of floor tiles at the bottom, easing at both ends.
    const cell = unit * 0.14
    const columns = Math.max(3, Math.floor(width / cell) - 1)
    const left = (width - columns * cell) / 2
    const top = height - cell * 1.6
    context.fillStyle = palette.floor
    for (let column = 0; column < columns; column++) {
      context.beginPath()
      context.roundRect(left + column * cell + cell * 0.04, top + cell * 0.04, cell * 0.92, cell * 0.92, cell * 0.12)
      context.fill()
    }
    const cycle = (seconds / slideSeconds) % 2
    const travel = cycle < 1 ? cycle : 2 - cycle
    const eased = travel * travel * (3 - 2 * travel)
    context.fillStyle = palette.puck
    context.beginPath()
    context.arc(left + (0.5 + eased * (columns - 1)) * cell, top + cell / 2, cell * 0.34, 0, Math.PI * 2)
    context.fill()
  }

  const tick = (time: number) => {
    seconds += lastTime === undefined ? 0 : (time - lastTime) / 1000
    lastTime = time
    draw()
    frame = requestAnimationFrame(tick)
  }

  const stop = () => {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    lastTime = undefined
  }

  return {
    resize(next) {
      viewport = next
      canvas.width = Math.round(next.width * next.pixelRatio)
      canvas.height = Math.round(next.height * next.pixelRatio)
      draw()
    },
    resume() {
      stop()
      // A still picture for players who asked for less motion, and no animation frames at all.
      if (services.prefersReducedMotion()) draw()
      else frame = requestAnimationFrame(tick)
    },
    pause: stop,
  }
}
