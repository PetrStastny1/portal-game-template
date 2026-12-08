// Stands in for a real game until one is selected in ./index.ts. It proves the contract end to end: it draws into a
// canvas of its own, sized to the host at the device pixel ratio, and "solves" its level for the video hook.

import type { GameDefinition, Viewport } from './contract.ts'

const solutionPlaybackMs = 300

export const placeholderGame: GameDefinition<null> = {
  levelCount: 1,
  betterScore: 'lower',
  storage: { initial: () => null, parse: () => null },
  create(host, services) {
    const canvas = document.createElement('canvas')
    canvas.className = 'placeholder-game'
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    host.append(canvas)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D is not available')
    let viewport: Viewport = { width: 0, height: 0, pixelRatio: 1 }
    let level = 1
    let solved = false
    let playback: ReturnType<typeof setTimeout> | undefined

    const draw = () => {
      const { width, height, pixelRatio } = viewport
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      context.fillStyle = '#f5f5f7'
      context.fillRect(0, 0, width, height)
      const side = Math.min(width, height) / 3
      context.fillStyle = solved ? '#34c759' : '#1d1d1f'
      context.fillRect((width - side) / 2, (height - side) / 2, side, side)
    }

    const begin = () => {
      solved = false
      draw()
      services.gameplayStart()
    }

    return {
      async startLevel(next) {
        level = next
        begin()
      },
      restart: begin,
      pause: () => undefined,
      resume: () => undefined,
      resize(next) {
        viewport = next
        draw()
      },
      destroy() {
        clearTimeout(playback)
        canvas.remove()
      },
      playSolution: () =>
        new Promise((resolve) => {
          playback = setTimeout(() => {
            solved = true
            draw()
            services.gameplayStop()
            services.reportOutcome({ kind: 'won', level, stars: 3, score: 0 })
            resolve()
          }, solutionPlaybackMs)
        }),
    }
  },
}
