import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { layout, palette } from '../src/demo/board.ts'
import levels from '../src/demo/levels/levels.json' with { type: 'json' }
import { move, readBoard } from '../src/demo/rules.ts'
import type { Move, State } from '../src/demo/rules.ts'

const [first] = levels
const board = readBoard(first.level)
const solution = first.solution as Move[]
const keys: Record<Move, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
const offsets: Record<Move, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

const rgb = (hex: string) => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16))

/** Where the puck stands before each move of the solution and after the last one. */
const stops = solution.reduce<State[]>(
  (states, direction) => [...states, move(board, states[states.length - 1], direction)],
  [{ cell: board.start, doorsOpen: false }],
)

async function openFirstLevel(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expect(page.locator('.game-host canvas')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.__gameTestControl !== undefined)).toBe(true)
  await page.evaluate(() => window.__gameTestControl!.openLevel(1))
  return errors
}

async function boardGeometry(page: Page) {
  const box = await page.locator('.game-host canvas').boundingBox()
  expect(box).not.toBeNull()
  const area = layout(box!, board.size)
  const centre = (cell: number) => ({
    x: box!.x + area.left + ((cell % board.size) + 0.5) * area.cell,
    y: box!.y + area.top + (Math.floor(cell / board.size) + 0.5) * area.cell,
  })
  /** A point next to the puck in the direction of the move, still inside its own cell. */
  const towards = (cell: number, direction: Move) => {
    const [dx, dy] = offsets[direction]
    return { x: centre(cell).x + dx * area.cell * 0.4, y: centre(cell).y + dy * area.cell * 0.4 }
  }
  const colourAt = (cell: number) =>
    page.locator('.game-host canvas').evaluate(
      (canvas: HTMLCanvasElement, { x, y }) =>
        Array.from(canvas.getContext('2d')!.getImageData(x * devicePixelRatio, y * devicePixelRatio, 1, 1).data.slice(0, 3)),
      { x: centre(cell).x - box!.x, y: centre(cell).y - box!.y },
    )
  return { towards, colourAt }
}

/** Plays the solution with `input` and checks after every move that the puck stopped where the rules say. */
async function playThrough(page: Page, input: (direction: Move, from: number) => Promise<void>) {
  const { colourAt } = await boardGeometry(page)
  await expect.poll(() => colourAt(board.start)).toEqual(rgb(palette.puck))
  for (const [index, direction] of solution.entries()) {
    await input(direction, stops[index].cell)
    const last = index === solution.length - 1
    await expect.poll(() => colourAt(stops[index + 1].cell)).toEqual(rgb(last ? palette.won : palette.puck))
  }
}

test('the level can be won by clicking next to the puck', async ({ page }) => {
  const errors = await openFirstLevel(page)
  const { towards } = await boardGeometry(page)
  await playThrough(page, async (direction, from) => {
    const point = towards(from, direction)
    await page.mouse.click(point.x, point.y)
  })
  expect(errors).toEqual([])
})

test('the level can be won with the arrow keys', async ({ page }) => {
  const errors = await openFirstLevel(page)
  await playThrough(page, (direction) => page.keyboard.press(keys[direction]))
  expect(errors).toEqual([])
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true })

  test('the level can be won by tapping next to the puck', async ({ page }) => {
    const errors = await openFirstLevel(page)
    const { towards } = await boardGeometry(page)
    await playThrough(page, async (direction, from) => {
      const point = towards(from, direction)
      await page.touchscreen.tap(point.x, point.y)
    })
    expect(errors).toEqual([])
  })
})

test('playSolution wins the level by itself', async ({ page }) => {
  const errors = await openFirstLevel(page)
  const { colourAt } = await boardGeometry(page)
  await page.evaluate(() => window.__gameTestControl!.playSolution())
  expect(await colourAt(board.goal)).toEqual(rgb(palette.won))
  expect(errors).toEqual([])
})

test('the game follows the contract: sharp resize, pause, outcome, restart and a clean destroy', async ({ page }) => {
  // A dev server page without the template's own game, so only the instance under test hears keys and asks for frames.
  await page.goto('/sounds.html')
  const codes = solution.map((direction) => keys[direction])
  expect(codes.length, 'the steps below play the first three moves').toBeGreaterThanOrEqual(3)

  const report = await page.evaluate(async (solutionCodes) => {
    const modulePath = '/src/demo/index.ts'
    const { demoGame } = (await import(modulePath)) as typeof import('../src/demo/index.ts')

    // Track animation frames, so the test sees whether the game still runs its loop.
    const pending = new Set<number>()
    const request = window.requestAnimationFrame.bind(window)
    const cancel = window.cancelAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => {
      const id = request((time) => {
        pending.delete(id)
        callback(time)
      })
      pending.add(id)
      return id
    }
    window.cancelAnimationFrame = (id) => {
      pending.delete(id)
      cancel(id)
    }

    const log: unknown[] = []
    let reducedMotion = true
    const host = document.createElement('div')
    host.style.cssText = 'position: fixed; inset: 0 auto auto 0; width: 300px; height: 200px'
    document.body.append(host)
    const instance = demoGame.create(host, {
      sound: { play: (effect) => log.push(`sound ${effect}`) },
      haptics: { pulse: (pattern) => log.push(`haptic ${pattern}`) },
      language: () => 'en',
      text: (key) => (key === 'gameArea' ? 'Game' : key),
      prefersReducedMotion: () => reducedMotion,
      storage: { read: () => null, write: () => undefined },
      gameplayStart: () => log.push('gameplay start'),
      gameplayStop: () => log.push('gameplay stop'),
      requestPause: () => undefined,
      tutorial: { offerSkip: () => () => undefined },
      reportOutcome: (outcome) => log.push(outcome),
    })
    instance.resize({ width: 300, height: 200, pixelRatio: 2 })
    const canvas = host.querySelector('canvas')!
    const backing = [canvas.width, canvas.height]
    const label = canvas.getAttribute('aria-label')
    const press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))

    await instance.startLevel(1)
    instance.pause()
    press(solutionCodes[0])
    const movesWhilePaused = log.filter((entry) => entry === 'sound move').length
    instance.resume()
    for (const code of solutionCodes) press(code)
    const won = [...log]

    log.length = 0
    instance.restart()
    reducedMotion = false
    press(solutionCodes[0])
    // Pressed while the puck still slides: waits for the slide to end instead of getting lost.
    press(solutionCodes[1])
    const animating = pending.size
    instance.pause()
    const framesWhilePaused = pending.size
    instance.resume()
    const framesAfterResume = pending.size
    await new Promise<void>((resolve) => {
      const waitForRest = () => (pending.size === 0 ? resolve() : setTimeout(waitForRest, 20))
      waitForRest()
    })
    const movesAfterQueue = log.filter((entry) => entry === 'sound move').length
    press(solutionCodes[2])
    const animatingBeforeDestroy = pending.size
    instance.destroy()
    const framesAfterDestroy = pending.size
    const childrenAfterDestroy = host.childElementCount
    const logBeforeLateKey = log.length
    press(solutionCodes[0])
    const reactsAfterDestroy = log.length !== logBeforeLateKey
    host.remove()
    return {
      backing,
      label,
      movesWhilePaused,
      won,
      afterRestart: log.slice(0, 2),
      animating,
      movesAfterQueue,
      animatingBeforeDestroy,
      framesWhilePaused,
      framesAfterResume,
      framesAfterDestroy,
      childrenAfterDestroy,
      reactsAfterDestroy,
    }
  }, codes)

  expect(report.backing).toEqual([600, 400])
  expect(report.label).toBe('Game')
  expect(report.movesWhilePaused).toBe(0)
  expect(report.won.filter((entry) => typeof entry === 'object')).toEqual([
    { kind: 'won', level: 1, stars: 3, score: solution.length },
  ])
  expect(report.won[0]).toBe('gameplay start')
  expect(report.won).toContain('gameplay stop')
  expect(report.won).toContain('sound toggle')
  expect(report.afterRestart).toEqual(['gameplay start', 'sound move'])
  expect(report.animating).toBeGreaterThan(0)
  expect(report.movesAfterQueue).toBe(2)
  expect(report.animatingBeforeDestroy).toBeGreaterThan(0)
  expect(report.framesWhilePaused).toBe(0)
  expect(report.framesAfterResume).toBeGreaterThan(0)
  expect(report.framesAfterDestroy).toBe(0)
  expect(report.childrenAfterDestroy).toBe(0)
  expect(report.reactsAfterDestroy).toBe(false)
})
