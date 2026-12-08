import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gameConfig } from '../config.ts'
import { createInterstitialPolicy, type InterstitialRules } from './interstitial.ts'

const minute = 60_000

function policy(rules: InterstitialRules = gameConfig.interstitial) {
  const clock = { now: 0 }
  return { clock, policy: createInterstitialPolicy(rules, () => clock.now) }
}

test('the defaults are one ad per 3 levels, 3 minutes apart, after level 5', () => {
  assert.deepEqual(gameConfig.interstitial, { afterLevel: 5, everyLevels: 3, minIntervalMs: 3 * minute })
})

test('no ad after one of the first 5 levels, the 6th may have one', () => {
  const { clock, policy: rules } = policy()
  clock.now = 10 * minute
  for (let level = 1; level <= 5; level++) assert.equal(rules.allowAfterWin(level), false, `level ${level}`)
  assert.equal(rules.allowAfterWin(6), true)
})

test('at most one ad per 3 levels won', () => {
  const { clock, policy: rules } = policy({ afterLevel: 0, everyLevels: 3, minIntervalMs: 0 })
  clock.now = 0
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((level) => rules.allowAfterWin(level)), [false, false, true, false, false, true, false])
})

test('an ad needs 3 minutes since the previous one', () => {
  const { clock, policy: rules } = policy({ afterLevel: 0, everyLevels: 1, minIntervalMs: 3 * minute })
  assert.equal(rules.allowAfterWin(1), true)
  clock.now = 3 * minute - 1
  assert.equal(rules.allowAfterWin(2), false)
  clock.now = 3 * minute
  assert.equal(rules.allowAfterWin(3), true)
})

test('levels won while the wait lasts still count towards the next ad', () => {
  const { clock, policy: rules } = policy({ afterLevel: 0, everyLevels: 3, minIntervalMs: 3 * minute })
  assert.deepEqual([1, 2, 3].map((level) => rules.allowAfterWin(level)), [false, false, true])
  clock.now = minute
  assert.deepEqual([4, 5, 6].map((level) => rules.allowAfterWin(level)), [false, false, false])
  clock.now = 3 * minute
  assert.equal(rules.allowAfterWin(7), true)
})

test('a game can change the rules', () => {
  const { policy: rules } = policy({ afterLevel: 1, everyLevels: 1, minIntervalMs: 0 })
  assert.deepEqual([1, 2, 3].map((level) => rules.allowAfterWin(level)), [false, true, true])
})
