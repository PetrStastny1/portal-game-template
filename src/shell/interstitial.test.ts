import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gameConfig } from '../config.ts'
import { allowsInterstitial } from './interstitial.ts'

test('the default is no ad after the first 5 levels and no timer or counter of the shell', () => {
  assert.deepEqual(gameConfig.interstitial, { afterLevel: 5 })
})

test('no ad after one of the first 5 levels, the 6th may have one', () => {
  for (let level = 1; level <= 5; level++) assert.equal(allowsInterstitial(gameConfig.interstitial, level), false, `level ${level}`)
  assert.equal(allowsInterstitial(gameConfig.interstitial, 6), true)
})

test('every later win may ask: the portal decides how often an ad appears', () => {
  for (let level = 6; level <= 20; level++) assert.equal(allowsInterstitial(gameConfig.interstitial, level), true)
})

test('a game can change the rule', () => {
  assert.deepEqual([1, 2, 3].map((level) => allowsInterstitial({ afterLevel: 1 }, level)), [false, true, true])
})
