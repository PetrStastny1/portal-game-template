# Texty a jazyk

Typy: `src/i18n/contract.ts`, popis volání: `docs/plan/API.md`, sekce „Texty a jazyk“. Implementace: `src/i18n/index.ts`.

## Požadavky

### R1 Výběr jazyka

`chooseLanguage(saved, browserLanguages)` vrátí uloženou volbu hráče; když žádná není, první jazyk z `browserLanguages`, který hra podporuje (`gameConfig.languages`), porovnaný podle primární části značky bez ohledu na velikost písmen; jinak první jazyk z `gameConfig.languages`. Funkce nesahá na `navigator`. Shell jí jako první jazyk předá `Platform.language` (CrazyGames locale, Poki `getLanguage()`), až pak `navigator.languages`.

- **Scénář:** Uložené `cs` vyhrává nad prohlížečem `['en-US']`. Ověřuje `src/i18n/i18n.test.ts`.
- **Scénář:** `['de-DE', 'cs-CZ', 'en']` bez uložené volby dá `cs`. Ověřuje `src/i18n/i18n.test.ts`.
- **Scénář:** `['de-DE', 'fr']` i prázdný seznam dají `en`. Ověřuje `src/i18n/i18n.test.ts`.

### R2 Slovníky

`en.json` určuje klíče, `cs.json` má přesně stejné klíče, žádný text není prázdný. Texty mají stejné zástupné symboly `{name}` v obou jazycích. Slovníky pokrývají texty šablony: titul, výběr úrovní a světy, nastavení (hudba, efekty, vibrace, jazyk), pauzu, výsledek úrovně, denní odměnu, chybu startu, nedostupnou reklamu a upozornění na neukládání postupu. Množná čísla se nepoužívají: číslo stojí samostatně za dvojtečkou (`Mince: {coins}`).

- **Scénář:** Klíče `cs.json` a `en.json` se shodují. Ověřuje `src/i18n/catalog.test.ts`.
- **Scénář:** Každý klíč má v obou jazycích stejné zástupné symboly. Ověřuje `src/i18n/i18n.test.ts`.

### R3 Překlad

`createI18n(language)` vrací `translate`, který doplní `{name}` z hodnot (číslo i text); neznámý zástupný symbol nechá beze změny. `setLanguage` přepne jazyk, další `translate` už vrací nový.

- **Scénář:** `translate('coins', { coins: 20 })` dá `Coins: 20`, bez hodnoty `Coins: {coins}`. Ověřuje `src/i18n/i18n.test.ts`.
- **Scénář:** Po `setLanguage('cs')` dá stejné volání `Mince: 20`. Ověřuje `src/i18n/i18n.test.ts`.
