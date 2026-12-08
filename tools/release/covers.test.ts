import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coverHtml, coverSizes } from './covers.ts'

const crazyGames = coverSizes.filter((size) => size.portal === 'crazygames')
const poki = coverSizes.filter((size) => size.portal === 'poki')

test('CrazyGames gets the three sizes it asks for, Poki one square of at least 628 px', () => {
  assert.deepEqual(crazyGames.map((size) => `${size.width}x${size.height}`), ['1920x1080', '800x1200', '800x800'])
  assert.equal(poki.length, 1)
  assert.equal(poki[0].width, poki[0].height)
  assert.ok(poki[0].width >= 628)
})

test('CrazyGames covers carry the game name and only that, Poki covers no text', () => {
  for (const size of crazyGames) assert.match(coverHtml(size, 'art.png', 'Marble Turn'), /<h1>Marble Turn<\/h1>/)
  for (const size of poki) assert.doesNotMatch(coverHtml(size, 'art.png', 'Marble Turn'), /<h1>|Marble Turn/)
})

test('the title sits at the bottom, never in the top left corner, and is escaped', () => {
  const html = coverHtml(crazyGames[0], 'art.png', '<b>Tom & Jerry</b>')
  assert.doesNotMatch(html, /top:|left:0/)
  assert.match(html, /bottom:6%/)
  assert.match(html, /&#60;b&#62;Tom &#38; Jerry/)
})
