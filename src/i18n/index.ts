import { gameConfig } from '../config.ts'
import type { ChooseLanguage, I18n, Language, MessageKey, MessageValues } from './contract.ts'
import cs from './cs.json' with { type: 'json' }
import en from './en.json' with { type: 'json' }

const catalogs: Record<Language, Record<MessageKey, string>> = { en, cs }

function isSupported(language: string): language is Language {
  return (gameConfig.languages as readonly string[]).includes(language)
}

export const chooseLanguage: ChooseLanguage = (saved, browserLanguages) => {
  if (saved) return saved
  for (const tag of browserLanguages) {
    const primary = tag.toLowerCase().split('-')[0]
    if (isSupported(primary)) return primary
  }
  return gameConfig.languages[0]
}

export function createI18n(language: Language): I18n {
  let current = language
  return {
    get language() {
      return current
    },
    translate(key, values: MessageValues = {}) {
      return catalogs[current][key].replaceAll(/\{(\w+)\}/g, (placeholder, name: string) =>
        Object.hasOwn(values, name) ? String(values[name]) : placeholder,
      )
    },
    setLanguage(next) {
      current = next
    },
  }
}
