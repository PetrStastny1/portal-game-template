import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMuting } from './muting.ts'

test('music and effects are audible by default and follow their own switches', () => {
  const muting = createMuting()
  assert.equal(muting.musicAudible, true)
  assert.equal(muting.effectsAudible, true)
  muting.setMusicEnabled(false)
  assert.equal(muting.musicAudible, false)
  assert.equal(muting.effectsAudible, true)
  muting.setMusicEnabled(true)
  muting.setEffectsEnabled(false)
  assert.equal(muting.musicAudible, true)
  assert.equal(muting.effectsAudible, false)
})

test('every mute reason silences both buses', () => {
  for (const reason of ['ad', 'hidden', 'portal'] as const) {
    const muting = createMuting()
    muting.setMuted(reason, true)
    assert.equal(muting.musicAudible, false, reason)
    assert.equal(muting.effectsAudible, false, reason)
    muting.setMuted(reason, false)
    assert.equal(muting.musicAudible, true, reason)
    assert.equal(muting.effectsAudible, true, reason)
  }
})

test('sound returns only after all reasons are gone, and repeating a reason does not stack', () => {
  const muting = createMuting()
  muting.setMuted('ad', true)
  muting.setMuted('ad', true)
  muting.setMuted('hidden', true)
  muting.setMuted('ad', false)
  assert.equal(muting.effectsAudible, false)
  muting.setMuted('hidden', false)
  assert.equal(muting.effectsAudible, true)
  muting.setMuted('portal', false)
  assert.equal(muting.effectsAudible, true)
})

test('a switch that is off stays off after the reasons are gone', () => {
  const muting = createMuting()
  muting.setEffectsEnabled(false)
  muting.setMuted('ad', true)
  muting.setMuted('ad', false)
  assert.equal(muting.effectsAudible, false)
  assert.equal(muting.musicAudible, true)
})
