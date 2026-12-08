import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gameConfig } from '../config.ts'
import cs from './cs.json' with { type: 'json' }
import en from './en.json' with { type: 'json' }

const catalogs: Record<(typeof gameConfig.languages)[number], Record<string, string>> = { en, cs }

test('every supported language has the same keys as en.json, none of them empty', () => {
  for (const language of gameConfig.languages) {
    const catalog = catalogs[language]
    assert.deepEqual(Object.keys(catalog).sort(), Object.keys(en).sort(), language)
    for (const [key, text] of Object.entries(catalog)) assert.ok(text.trim() !== '', `${language}: ${key}`)
  }
})
