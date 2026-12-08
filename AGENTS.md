# Portal Game Template

Obecná pravidla jsou v globálních pravidlech vývoje (`~/.claude/rules/agent-kit.md`, `~/.codex/AGENTS.md`). Tady je jen to, co platí pro tento projekt. Když se pravidla liší, platí tento soubor.

## O projektu

- Šablona pro casual hádankové HTML5 hry na CrazyGames a Poki. Nová hra = kopie šablony, vlastní herní logika, úrovně a grafika.
- Statická stránka bez backendu, databáze a účtů. Postup hráče je v `localStorage`, na CrazyGames v `SDK.data` (Progress Save).
- Herní vrstva je oddělená kontraktem a nepředpokládá DOM vykreslení: první hra na šabloně bude 3D na Three.js, ukázková hra kreslí do `<canvas>`.
- Plán, balíčky a hranice: `docs/plan/PLAN.md`. Kontrakty: `docs/plan/API.md`. Soupis převzatých částí z Parcel Pull, Dockside Jam a Postcard Trail: `docs/plan/INVENTORY.md`. Rozhodnutí: `docs/decisions/`. Specifikace oblastí: `docs/specs/<oblast>/`.

## Stack

Podrobně v `docs/decisions/0001-stack.md`. TypeScript 7 + Vite 8 bez UI frameworku, oxlint, `node --test` přímo nad `.ts`, Playwright (Chromium + WebKit), Node podle `.nvmrc`.

## Příkazy

```bash
npm ci
PORT=5173 npm run dev       # vývoj; PORT volí port dev serveru
npm run lint                # oxlint --deny-warnings src tools e2e
npm run typecheck
npm test                    # node --test "src/**/*.test.ts" "tools/**/*.test.ts" (včetně ověření úrovní)
npm run build               # build pro GitHub Pages (base z gameConfig.pagesBase)
E2E_PORT=43210 npm run test:e2e
```

Každý worktree a každý souběžný běh má vlastní `PORT` a `E2E_PORT`. Před předáním projdou `lint`, `typecheck`, `test`, `build` a relevantní e2e (`~/.claude/skills/handoff/scripts/check.sh`).

## Struktura

- `src/config.ts`: identita hry (id pro klíče úložiště, název, jazyky, velikost světa, cesta pro Pages). Čte ho i `vite.config.ts`.
- `src/platform/`: lokální, CrazyGames a Poki adaptér, načtení SDK s rozpočtem.
- `src/save/`: profil, verze a migrace, výběr úložiště, přenos.
- `src/i18n/`: `en.json`, `cs.json`, výběr jazyka.
- `src/audio/`, `src/haptics/`: zvuk a vibrace.
- `src/shell/`, `src/styles/`: rám, pozadí, obrazovky a okna šablony, tokeny.
- `src/game/`: kontrakt herní vrstvy a výběr hry (`index.ts`).
- `src/demo/`: ukázková hra.
- `src/dev/` + `sounds.html`: jen pro vývoj, do buildu se nedostanou.
- `tools/levels/`: obecný řešič, generátor, řazení a ověření úrovní. `tools/release/`: portálové buildy, kontrola balíčku, videa a snímky.
- `e2e/`: Playwright.

## Kontrakty a kdo je mění

| Soubor | Implementuje |
|---|---|
| `src/platform/contract.ts` | `src/platform/` |
| `src/save/contract.ts` | `src/save/` |
| `src/i18n/contract.ts` | `src/i18n/` |
| `src/audio/contract.ts` | `src/audio/` |
| `src/haptics/contract.ts` | `src/haptics/` |
| `src/game/contract.ts` | hra (`src/demo/`, později vlastní hra) |
| `tools/levels/contract.ts` | `tools/levels/` a hra (`LevelGame`) |

Kontrakty a `docs/plan/API.md` mění jen balíček foundation; pozdější změna jde přes manažera. Když kontrakt nestačí, balíček se zastaví a vrátí, co chybí. Sdílenou konfiguraci (`package.json`, `.github/`, `vite.config.ts`, `tsconfig.json`, `playwright.config.ts`) mění foundation a release; balíček úrovní smí přidat jen skripty `levels:*`.

## Referenční moduly

- `src/game/contract.ts`: podoba kontraktu – typy s dokumentací chování, žádná implementace.
- `src/game/placeholder.ts`: nejmenší hra podle kontraktu, vlastní `<canvas>`, ostré vykreslení podle `pixelRatio`.
- `src/config.test.ts`, `src/i18n/catalog.test.ts`: unit testy přes `node:test` nad skutečnými daty.
- `e2e/smoke.spec.ts`: e2e přes skutečnou stránku, přístupné lokátory, žádné chyby v konzoli.

Styl kódu podle Parcel Pull: bez středníků, jednoduché uvozovky, 2 mezery, importy s příponou `.ts`, `import type` pro typy.

## Hranice

- Volání SDK portálů jen v `src/platform/`. Zbytek hry zná jen `Platform`.
- Stav hry a profilu je nezávislý na vykreslení: logika a nástroje úrovní (`tools/levels/`, herní pravidla) nesahají na DOM, `Date.now()`, `Math.random()` ani úložiště. Čas a náhoda (seed) přicházejí zvenku.
- Šablona do herního hostu nic nevkládá a nečte ho.
- Texty hráči jen z `src/i18n`, nikdy natvrdo v kódu. Obě jazykové verze mají stejné klíče.
- Testovací háčky (`window.__gameTestPlatform` a další z `docs/plan/API.md`) jen za `import.meta.env.DEV`. Produkční build je nesmí obsahovat.
- `sounds.html` a `src/dev/` jen v dev serveru.

## Diffy pro review

Vynech generované a binární soubory: `package-lock.json`, `dist/`, `release/`, `test-results/`, `playwright-report/`, obrázky, zvuky a písma (`*.png`, `*.jpg`, `*.webp`, `*.svg`, `*.mp3`, `*.ogg`, `*.woff2`, `*.mp4`).

```bash
git diff main -- . ':(exclude)package-lock.json' ':(exclude)*.png' ':(exclude)*.jpg' ':(exclude)*.webp' ':(exclude)*.svg' ':(exclude)*.mp3' ':(exclude)*.ogg' ':(exclude)*.woff2' ':(exclude)*.mp4'
```

## Prostředí

- Testovací náhled: GitHub Pages `https://petrstastny1.github.io/portal-game-template/` (push do `main` a `release/**`), až bude repozitář na GitHubu založený.
- Nahrání na CrazyGames a Poki dělá Petr. Agent na portály nesahá.
