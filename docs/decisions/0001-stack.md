# 0001 Stack šablony

Datum: 2026-12-08. Stav: přijato (plán schválený arbitrem, viz `LOG.md`).

## Rozhodnutí

Stejný stack jako Parcel Pull, jeden npm balíček (ne workspaces `api/web/e2e` ze skillu `new-project`): šablona je statická hra bez backendu a databáze, Parcel Pull je ověřený vzor a nové hry z ní mají jít rychle.

| Co | Verze | Proč |
|---|---|---|
| Node.js | 26.14.0 (`.nvmrc`) | Aktuální Active LTS (Lithium, vydáno 2026-11-30). `node --test` spouští `.ts` přímo díky odstraňování typů. [Node.js releases](https://nodejs.org/en/about/previous-releases) |
| TypeScript | ~7.0.2 | Nejnovější stabilní major s opravnou verzí (7.0.2 z 2026-07-08); 7.1 je jen beta/RC. Nativní `tsc`. |
| Vite | ^8.4.1 | Nejnovější stabilní (8.4.1 z 2026-12-02), major 8 venku od 2026-03. Projekt založený generátorem `create-vite@9.4.0` se šablonou `vanilla-ts`. |
| oxlint | ^1.97.0 | Nejnovější stabilní, stejný linter jako Parcel Pull a výchozí linter `create-vite`. Bez vlastní konfigurace, `--deny-warnings`. |
| @playwright/test | ^1.65.2 | Nejnovější stabilní (1.65.2 z 2026-12-01). Projekty Chromium a WebKit. |
| @types/node | ^26.6.11 | Typy k Node 26. |

Verze ověřené `npm view <balíček> version` a `npm view <balíček> time` dne 2026-12-08.

Bez UI frameworku: obrazovky šablony jsou několik oken a seznam úrovní, DOM a CSS stačí a hra nenese runtime navíc. Three.js šablona nemá; přidá ho hra, která ho potřebuje (herní kontrakt je na vykreslení nezávislý).

Bez Prettieru a Dependabotu (vyloučeno zadáním). Bez jobů auditu, gitleaks a semgrepu z Dockside Jam: šablona nemá produkční závislosti ani tajné údaje.

## Důsledky

- Testy logiky a nástrojů běží přes `node --test` bez transpilace; kód smí používat jen syntaxi TypeScriptu, kterou jde odstranit (`erasableSyntaxOnly`).
- Lokálně je potřeba Node 26 (`nvm use`). CI bere verzi z `.nvmrc`.
- Porty: dev server `PORT`, Playwright `E2E_PORT` (výchozí 43210), aby šlo pustit víc kopií vedle sebe.
