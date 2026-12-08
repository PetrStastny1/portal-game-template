import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGameplay } from './gameplay.ts'

function setup() {
  const log: string[] = []
  let clock = 0
  const gameplay = createGameplay(
    {
      portal: (running) => log.push(running ? 'portal start' : 'portal stop'),
      freeze: (frozen) => log.push(frozen ? 'freeze' : 'thaw'),
    },
    () => clock,
    ['loading'],
  )
  return { gameplay, log, advance: (ms: number) => (clock += ms) }
}

test('the portal hears gameplay only while the game wants it and nothing holds it', () => {
  const { gameplay, log } = setup()
  gameplay.gameWants(true)
  assert.deepEqual(log, [])
  gameplay.release('loading')
  assert.deepEqual(log, ['thaw', 'portal start'])
  gameplay.hold('window')
  gameplay.hold('hidden')
  gameplay.release('window')
  assert.deepEqual(log, ['thaw', 'portal start', 'portal stop', 'freeze'])
  gameplay.release('hidden')
  gameplay.gameWants(false)
  assert.deepEqual(log.slice(4), ['thaw', 'portal start', 'portal stop'])
})

test('repeated holds and wishes send nothing twice', () => {
  const { gameplay, log } = setup()
  gameplay.release('loading')
  gameplay.gameWants(true)
  gameplay.gameWants(true)
  gameplay.hold('ad')
  gameplay.hold('ad')
  assert.deepEqual(log, ['thaw', 'portal start', 'portal stop', 'freeze'])
  assert.equal(gameplay.isHeld('ad'), true)
})

test('the duration counts only running time and restarts with a new attempt', () => {
  const { gameplay, advance } = setup()
  gameplay.release('loading')
  gameplay.newAttempt()
  advance(500)
  gameplay.gameWants(true)
  advance(1_000)
  gameplay.hold('window')
  advance(60_000)
  gameplay.release('window')
  advance(250)
  assert.equal(gameplay.duration(), 1_250)
  gameplay.gameWants(false)
  advance(10_000)
  assert.equal(gameplay.duration(), 1_250)
  gameplay.newAttempt()
  assert.equal(gameplay.duration(), 0)
})
