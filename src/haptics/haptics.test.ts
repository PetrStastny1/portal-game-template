import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHaptics, hapticPatterns } from './index.ts'

function device(maxTouchPoints: number, withVibrate = true) {
  const calls: number[][] = []
  const vibrate = (pattern: number[]) => {
    calls.push(pattern)
    return true
  }
  return { calls, device: withVibrate ? { vibrate, maxTouchPoints } : { maxTouchPoints } }
}

test('vibration is supported only with navigator.vibrate and a touch screen', () => {
  assert.equal(createHaptics(device(5).device).supported, true)
  assert.equal(createHaptics(device(0).device).supported, false)
  assert.equal(createHaptics(device(5, false).device).supported, false)
})

test('pulse vibrates with the pattern of the event', () => {
  const { calls, device: phone } = device(5)
  const haptics = createHaptics(phone)
  haptics.pulse('tap')
  haptics.pulse('failure')
  assert.deepEqual(calls, [hapticPatterns.tap, hapticPatterns.failure])
})

test('a switched-off vibration never vibrates and the switch can be turned back on', () => {
  const { calls, device: phone } = device(5)
  const haptics = createHaptics(phone)
  haptics.setEnabled(false)
  haptics.pulse('success')
  assert.equal(calls.length, 0)
  haptics.setEnabled(true)
  haptics.pulse('success')
  assert.equal(calls.length, 1)
})

test('an unsupported device does nothing, even when switched on', () => {
  const { calls, device: desktop } = device(0)
  const haptics = createHaptics(desktop)
  haptics.setEnabled(true)
  haptics.pulse('tap')
  assert.equal(calls.length, 0)
})
