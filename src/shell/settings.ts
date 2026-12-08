// Settings window: music, sound effects, vibration (only where the device vibrates) and language.

import { gameConfig } from '../config.ts'
import type { Language, MessageKey, Translate } from '../i18n/contract.ts'
import type { Settings } from '../save/contract.ts'
import type { WindowContent } from './dialog.ts'

/** The name of each language in that language. A game that adds a language adds its key here and to the catalogs. */
const languageNames: Record<Language, MessageKey> = { en: 'languageEn', cs: 'languageCs' }

type Switch = 'music' | 'effects' | 'vibration'

export interface SettingsWindowOptions {
  text: Translate
  settings: Readonly<Settings>
  language: Language
  vibrationSupported: boolean
  onSwitch(setting: Switch, enabled: boolean): void
  onLanguage(language: Language): void
  onClose(): void
}

function switchRow(label: string, checked: boolean, change: (enabled: boolean) => void): HTMLElement {
  const row = document.createElement('div')
  row.className = 'setting-row'
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'switch'
  button.setAttribute('role', 'switch')
  button.setAttribute('aria-checked', String(checked))
  const name = document.createElement('span')
  name.className = 'setting-name'
  name.textContent = label
  const track = document.createElement('span')
  track.className = 'switch-track'
  track.setAttribute('aria-hidden', 'true')
  button.append(name, track)
  button.addEventListener('click', () => {
    const enabled = button.getAttribute('aria-checked') !== 'true'
    button.setAttribute('aria-checked', String(enabled))
    change(enabled)
  })
  row.append(button)
  return row
}

export function settingsWindow(options: SettingsWindowOptions): WindowContent {
  const { text, settings } = options
  const rows = [
    switchRow(text('music'), settings.music, (enabled) => options.onSwitch('music', enabled)),
    switchRow(text('effects'), settings.effects, (enabled) => options.onSwitch('effects', enabled)),
  ]
  if (options.vibrationSupported) {
    rows.push(switchRow(text('vibration'), settings.vibration, (enabled) => options.onSwitch('vibration', enabled)))
  }

  const languageRow = document.createElement('label')
  languageRow.className = 'setting-row'
  const languageName = document.createElement('span')
  languageName.className = 'setting-name'
  languageName.textContent = text('language')
  const select = document.createElement('select')
  select.className = 'select'
  for (const language of gameConfig.languages) {
    const option = new Option(text(languageNames[language]), language, false, language === options.language)
    option.lang = language
    select.append(option)
  }
  select.addEventListener('change', () => {
    const chosen = gameConfig.languages.find((language) => language === select.value)
    if (chosen) options.onLanguage(chosen)
  })
  languageRow.append(languageName, select)
  rows.push(languageRow)

  const list = document.createElement('div')
  list.className = 'setting-list'
  list.append(...rows)
  return { title: text('settings'), body: [list], dismiss: options.onClose }
}
