// `npm run levels:verify`, also part of `npm test`: every delivered levels.json passes verification and is exactly
// what `levels:generate` writes from the game's campaign settings.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { demoCampaign } from '../../src/demo/levels/campaign.ts'
import { buildCampaign } from './campaign.ts'
import { campaigns } from './campaigns.ts'
import type { DeliveredLevel } from './contract.ts'
import { verifyDelivered } from './verify.ts'

const read = (file: URL): DeliveredLevel<unknown, unknown>[] => JSON.parse(readFileSync(file, 'utf8'))

for (const { settings, levelCount } of campaigns) {
  test(`${settings.name}: the delivered levels pass verification`, () => {
    assert.deepEqual(verifyDelivered(settings.game, read(settings.file), { levelCount, maxStates: settings.maxStates }), [])
  })

  test(`${settings.name}: the delivered levels are what levels:generate writes`, () => {
    assert.deepEqual(read(settings.file), JSON.parse(JSON.stringify(buildCampaign(settings))))
  })
}

test('verification reports broken files', () => {
  const [first] = read(demoCampaign.file)
  const second = buildCampaign({ ...demoCampaign, count: 2, plan: { order: ['gate'], practiceLevels: 1 } })
  const check = (delivered: unknown[], levelCount = delivered.length) =>
    verifyDelivered(demoCampaign.game, delivered as DeliveredLevel<unknown, unknown>[], {
      levelCount,
      maxStates: demoCampaign.maxStates,
    })

  assert.deepEqual(check([first], 2), ['The file has 1 levels, the game shows 2'])
  assert.deepEqual(check([{ ...first, number: 2 }]), ['Level 1: numbered 2'])
  assert.deepEqual(check([first, first]), [
    'Level 2: numbered 1',
    'Level 2: the same puzzle as level 1',
    'Level 2: introduces gate, expected nothing',
  ])
  assert.deepEqual(check([{ ...first, solution: first.solution.slice(1) }]), [
    'Level 1: the stored solution does not solve it',
    `Level 1: the solution has ${first.solution.length - 1} moves, the shortest has ${first.solution.length}`,
  ])
  assert.ok(check([{ ...first, metrics: { ...first.metrics, states: 1 } }])[0].startsWith('Level 1: stored metrics'))
  assert.deepEqual(check([{ ...first, elements: [], fingerprint: 'x' }]), [
    'Level 1: stored elements differ',
    'Level 1: stored fingerprint differs',
    'Level 1: introduces gate, expected nothing',
  ])
  assert.deepEqual(check([{ ...first, introduces: undefined }]), ['Level 1: introduces nothing, expected gate'])
  // A level the solver cannot finish: the puck has no way out of its corner.
  const walledIn = { ...first, level: { rows: ['S#...', '#....', '.....', '.....', '....G'] } }
  assert.ok(check([walledIn]).includes('Level 1: the solver finds no solution (unsolvable after 1 states)'))
  assert.deepEqual(check(second), [])
})

test('the registry and the tools never import a game module', () => {
  const dir = new URL('./', import.meta.url)
  const files = readdirSync(dir).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
  for (const name of files) {
    const imports = [...readFileSync(new URL(name, dir), 'utf8').matchAll(/(?:from|import) '([^']+)'/g)].map((match) => match[1])
    const games = imports.filter((path) => /src\/[^/]+\/index(\.ts)?$/.test(path))
    assert.deepEqual(games, [], `${name} imports a game module`)
  }
})
