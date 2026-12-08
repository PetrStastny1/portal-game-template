import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gameConfig } from './config.ts'

// A new game edits src/config.ts first; these catch the edits that would break storage keys, language choice or Pages.
test('the game id is a lowercase slug usable as a storage key prefix', () => {
  assert.match(gameConfig.id, /^[a-z0-9]+(-[a-z0-9]+)*$/)
})

test('languages are listed once each', () => {
  assert.ok(gameConfig.languages.length > 0)
  assert.equal(new Set(gameConfig.languages).size, gameConfig.languages.length)
})

test('a world holds a whole positive number of levels', () => {
  assert.ok(Number.isInteger(gameConfig.levelsPerWorld) && gameConfig.levelsPerWorld > 0)
})

test('the Pages base is one path segment with both slashes', () => {
  assert.match(gameConfig.pagesBase, /^\/[^/]+\/$/)
})
