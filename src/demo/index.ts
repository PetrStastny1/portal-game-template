// The demo game: a short sliding puzzle drawn into a canvas. It shows what a game on the template provides — the
// contract in src/game/contract.ts, rules shared with the level tools, delivered levels with stored solutions.

import type { DeliveredLevel } from '../../tools/levels/contract.ts'
import type { GameDefinition, Viewport } from '../game/contract.ts'
import type { Stars } from '../save/contract.ts'
import { cellCentre, drawScene, layout } from './board.ts'
import levelsFile from './levels/levels.json' with { type: 'json' }
import { isStuck, move, readBoard } from './rules.ts'
import type { Board, Level, Move, State } from './rules.ts'

// `npm test` runs levels:verify over this file, so the game trusts it as it is.
const levels = levelsFile as readonly DeliveredLevel<Level, Move>[]

const slideMsPerCell = 70
const playbackPauseMs = 350

const keyMoves: Readonly<Partial<Record<string, Move>>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
}

/** Three stars for a shortest solution, two for up to half as many moves again, one otherwise. */
function starsFor(moves: number, shortest: number): Stars {
  if (moves <= shortest) return 3
  return moves <= Math.ceil(shortest * 1.5) ? 2 : 1
}

interface Attempt {
  number: number
  board: Board
  shortest: number
  solution: readonly Move[]
  state: State
  moves: number
  finished: boolean
}

interface Slide {
  from: number
  next: State
  elapsed: number
  duration: number
}

interface Playback {
  remaining: Move[]
  wait: number
  resolve(): void
  reject(error: Error): void
}

export const demoGame: GameDefinition<null> = {
  levelCount: levels.length,
  betterScore: 'lower',
  storage: { initial: () => null, parse: () => null },
  create(host, services) {
    const canvas = document.createElement('canvas')
    canvas.className = 'demo-game'
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    // Taps go to the game, not to scrolling or zooming the page.
    canvas.style.touchAction = 'none'
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', services.text('gameArea'))
    host.append(canvas)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D is not available')

    let viewport: Viewport = { width: 0, height: 0, pixelRatio: 1 }
    let attempt: Attempt | undefined
    let slide: Slide | undefined
    let playback: Playback | undefined
    // A move asked for while the puck still slides; it starts when the slide ends, so quick players lose no input.
    let queued: Move | undefined
    let paused = false
    let frame: number | undefined
    let lastFrameTime: number | undefined

    const draw = () => {
      if (!attempt) {
        drawScene(context, viewport, undefined)
        return
      }
      const { board, state } = attempt
      const at = (cell: number) => ({ row: Math.floor(cell / board.size), column: cell % board.size })
      let puck = at(state.cell)
      if (slide) {
        const from = at(slide.from)
        const to = at(slide.next.cell)
        const progress = 1 - (1 - slide.elapsed / slide.duration) ** 2
        puck = { row: from.row + (to.row - from.row) * progress, column: from.column + (to.column - from.column) * progress }
      }
      drawScene(context, viewport, { board, state, puck, won: attempt.finished && board.goal === state.cell })
    }

    const busy = () => slide !== undefined || playback !== undefined
    const schedule = () => {
      if (frame === undefined && !paused && busy()) frame = requestAnimationFrame(tick)
    }
    const stopLoop = () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      frame = undefined
      lastFrameTime = undefined
    }

    const finishMove = (current: Attempt, next: State) => {
      const pressed = current.board.tiles[next.cell] === 'B'
      current.state = next
      slide = undefined
      if (pressed) {
        services.sound.play('toggle')
        services.haptics.pulse('tap')
      }
      if (next.cell === current.board.goal) {
        current.finished = true
        services.gameplayStop()
        services.sound.play('win')
        services.haptics.pulse('success')
        services.reportOutcome({
          kind: 'won',
          level: current.number,
          stars: starsFor(current.moves, current.shortest),
          score: current.moves,
        })
        playback?.resolve()
        playback = undefined
        return
      }
      if (isStuck(current.board, next)) {
        current.finished = true
        services.gameplayStop()
        services.haptics.pulse('failure')
        services.reportOutcome({ kind: 'lost', level: current.number })
        return
      }
      const waiting = queued
      queued = undefined
      if (waiting) startMove(waiting)
    }

    const startMove = (direction: Move) => {
      if (!attempt) return
      const current = attempt
      const next = move(current.board, current.state, direction)
      if (next === current.state) {
        services.sound.play('blocked')
        return
      }
      current.moves++
      services.sound.play('move')
      const { size } = current.board
      const distance =
        Math.abs(Math.floor(next.cell / size) - Math.floor(current.state.cell / size)) +
        Math.abs((next.cell % size) - (current.state.cell % size))
      if (services.prefersReducedMotion()) finishMove(current, next)
      else slide = { from: current.state.cell, next, elapsed: 0, duration: distance * slideMsPerCell }
      draw()
      schedule()
    }

    const advance = (delta: number) => {
      if (slide && attempt) {
        slide.elapsed = Math.min(slide.elapsed + delta, slide.duration)
        if (slide.elapsed === slide.duration) finishMove(attempt, slide.next)
        return
      }
      if (!playback) return
      playback.wait -= delta
      if (playback.wait > 0) return
      const next = playback.remaining.shift()
      playback.wait = playbackPauseMs
      if (next) startMove(next)
    }

    function tick(time: number) {
      frame = undefined
      advance(lastFrameTime === undefined ? 0 : time - lastFrameTime)
      lastFrameTime = time
      draw()
      if (busy()) schedule()
      else lastFrameTime = undefined
    }

    const cancelPlayback = () => {
      playback?.reject(new Error('The solution playback was interrupted'))
      playback = undefined
    }

    const begin = (number: number) => {
      cancelPlayback()
      stopLoop()
      slide = undefined
      queued = undefined
      const delivered = levels[number - 1]
      const board = readBoard(delivered.level)
      attempt = {
        number,
        board,
        shortest: delivered.metrics.solutionLength,
        solution: delivered.solution,
        state: { cell: board.start, doorsOpen: false },
        moves: 0,
        finished: false,
      }
      draw()
      services.gameplayStart()
    }

    const playing = () => attempt !== undefined && !attempt.finished && !paused

    /** The player's move: now, after the current slide, or not at all while the solution plays. */
    const ask = (direction: Move) => {
      if (playback) return
      if (slide) queued = direction
      else startMove(direction)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const direction = keyMoves[event.code]
      if (!direction || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) {
        return
      }
      // Outside a running level the keys stay with the page, e.g. for the template's menus.
      if (!playing()) return
      event.preventDefault()
      if (!event.repeat) ask(direction)
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !attempt || !playing()) return
      event.preventDefault()
      const { board } = attempt
      // Aim from where the puck is heading, so a tap during a slide means the next move.
      const cell = slide ? slide.next.cell : attempt.state.cell
      const puck = cellCentre(layout(viewport, board.size), Math.floor(cell / board.size), cell % board.size)
      const bounds = canvas.getBoundingClientRect()
      const dx = event.clientX - bounds.left - puck.x
      const dy = event.clientY - bounds.top - puck.y
      if (dx === 0 && dy === 0) return
      if (Math.abs(dx) > Math.abs(dy)) ask(dx > 0 ? 'right' : 'left')
      else ask(dy > 0 ? 'down' : 'up')
    }

    window.addEventListener('keydown', onKeyDown)
    canvas.addEventListener('pointerdown', onPointerDown)

    return {
      async startLevel(number) {
        begin(number)
      },
      restart() {
        if (attempt) begin(attempt.number)
      },
      pause() {
        paused = true
        stopLoop()
      },
      resume() {
        paused = false
        schedule()
      },
      resize(next) {
        viewport = next
        canvas.width = Math.round(next.width * next.pixelRatio)
        canvas.height = Math.round(next.height * next.pixelRatio)
        draw()
      },
      languageChanged() {
        canvas.setAttribute('aria-label', services.text('gameArea'))
      },
      destroy() {
        cancelPlayback()
        stopLoop()
        window.removeEventListener('keydown', onKeyDown)
        canvas.removeEventListener('pointerdown', onPointerDown)
        canvas.remove()
      },
      playSolution() {
        if (!attempt) return Promise.reject(new Error('No level is started'))
        begin(attempt.number)
        const solution = attempt.solution
        return new Promise((resolve, reject) => {
          playback = { remaining: [...solution], wait: playbackPauseMs, resolve, reject }
          schedule()
        })
      },
    }
  },
}
