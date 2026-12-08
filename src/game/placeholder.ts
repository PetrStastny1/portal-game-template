// Stands in for a real game until one is selected in ./index.ts. It proves the contract end to end: it draws into a
// canvas of its own, sized to the host at the device pixel ratio.

import type { GameDefinition, Viewport } from './contract.ts'

export const placeholderGame: GameDefinition<null> = {
  levelCount: 1,
  betterScore: 'lower',
  storage: { initial: () => null, parse: () => null },
  create(host) {
    const canvas = document.createElement('canvas')
    canvas.className = 'placeholder-game'
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    host.append(canvas)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D is not available')
    let viewport: Viewport = { width: 0, height: 0, pixelRatio: 1 }

    const draw = () => {
      const { width, height, pixelRatio } = viewport
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      context.fillStyle = '#f5f5f7'
      context.fillRect(0, 0, width, height)
      const side = Math.min(width, height) / 3
      context.fillStyle = '#1d1d1f'
      context.fillRect((width - side) / 2, (height - side) / 2, side, side)
    }

    return {
      startLevel: async () => draw(),
      restart: draw,
      pause: () => undefined,
      resume: () => undefined,
      resize(next) {
        viewport = next
        draw()
      },
      destroy: () => canvas.remove(),
    }
  },
}
