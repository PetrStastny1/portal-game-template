// Contract of player-facing text. Described in docs/plan/API.md, "Texty a jazyk". Owned by WP1.
// en.json is the list of keys; cs.json has exactly the same keys. A game adds its own keys to both files.
// There are no plural forms: texts are worded so a bare number fits in every language (`Coins: {coins}`, not
// `{coins} coins`), because Czech would need three forms.

import type { Language } from '../config.ts'
import type en from './en.json'

export type { Language }

export type MessageKey = keyof typeof en
export type MessageValues = Readonly<Record<string, string | number>>

/** Returns the text of `key` in the current language with `{name}` placeholders filled from `values`. */
export type Translate = (key: MessageKey, values?: MessageValues) => string

/**
 * The player's saved choice wins; otherwise the first of the browser's languages (`navigator.languages`, primary
 * subtag only) that the game supports; otherwise the first language of `gameConfig.languages`.
 */
export type ChooseLanguage = (saved: Language | undefined, browserLanguages: readonly string[]) => Language

export interface I18n {
  readonly language: Language
  readonly translate: Translate
  /** Switches the language; screens read `translate` again afterwards. */
  setLanguage(language: Language): void
}
