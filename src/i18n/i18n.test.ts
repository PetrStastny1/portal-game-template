import assert from 'node:assert/strict'
import { test } from 'node:test'
import cs from './cs.json' with { type: 'json' }
import en from './en.json' with { type: 'json' }
import { chooseLanguage, createI18n } from './index.ts'

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()

test('chooseLanguage prefers the saved choice over the browser', () => {
  assert.equal(chooseLanguage('cs', ['en-US']), 'cs')
  assert.equal(chooseLanguage('en', ['cs']), 'en')
})

test('chooseLanguage takes the first supported browser language and ignores the region', () => {
  assert.equal(chooseLanguage(undefined, ['cs-CZ', 'en']), 'cs')
  assert.equal(chooseLanguage(undefined, ['de-DE', 'CS', 'en']), 'cs')
  assert.equal(chooseLanguage(undefined, ['en-GB']), 'en')
})

test('chooseLanguage falls back to the first configured language', () => {
  assert.equal(chooseLanguage(undefined, ['de-DE', 'fr']), 'en')
  assert.equal(chooseLanguage(undefined, []), 'en')
})

test('translate fills placeholders and leaves unknown ones untouched', () => {
  const i18n = createI18n('en')
  assert.equal(i18n.translate('coins', { coins: 20 }), 'Coins: 20')
  assert.equal(i18n.translate('page', { page: 2, pages: 5 }), 'Page: 2 / 5')
  assert.equal(i18n.translate('coins', { other: 1 }), 'Coins: {coins}')
  assert.equal(i18n.translate('coins'), 'Coins: {coins}')
  assert.equal(i18n.translate('play'), 'Play')
})

test('setLanguage switches the texts translate returns', () => {
  const i18n = createI18n('en')
  assert.equal(i18n.language, 'en')
  i18n.setLanguage('cs')
  assert.equal(i18n.language, 'cs')
  assert.equal(i18n.translate('coins', { coins: 20 }), 'Mince: 20')
})

test('cs.json uses the same placeholders as en.json in every text', () => {
  const texts: Record<string, string> = cs
  for (const [key, text] of Object.entries(en)) assert.deepEqual(placeholders(texts[key]), placeholders(text), key)
})
