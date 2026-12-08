# Plán: portal-game-template v1

## Cíl

Samostatný repozitář se šablonou pro casual hádankové hry na CrazyGames a Poki. Nová hra = zkopírovat šablonu, doplnit herní logiku, úrovně a grafiku. Šablona vychází z toho, co se opakuje v Parcel Pull (vzor, čistý `main`) a co má Dockside Jam navíc. Obsahuje krátkou ukázkovou hru s jednou úrovní, která projde CI i buildem pro CrazyGames. Herní vrstva nesmí předpokládat 2D/DOM vykreslení: první hra na šabloně bude 3D bludiště na Three.js.

Zdroje (jen čtení, nic v nich neměnit, nespouštět v nich build ani testy, nepřepínat větve):
- `/Users/petrstastny/Documents/Projekty/hry/parcel-pull` – vzor,
- `/Users/petrstastny/Documents/Projekty/hry/dockside-jam` – souběžně rozpracovaný na `release/dockside-jam-v1.4`,
- `/Users/petrstastny/Documents/Projekty/hry/postcard-trail`,
- `/Users/petrstastny/Documents/Projekty/hry/parcel-pull-balicky` – hotový balíček pro CrazyGames, text formuláře, obaly, snímky.

## Akceptační kritéria celku

1. `npm ci && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e` projde lokálně i v CI (GitHub Actions, Linux, Chromium a WebKit).
2. `npm run build:crazygames` vytvoří SLOŽKU s `index.html` v kořeni (ne ZIP), jen relativní cesty; `npm run release:check` ji ověří (index.html v kořeni, žádná absolutní cesta, počet souborů ≤ 1 500, velikost ≤ 50 MB a upozornění nad 20 MB, žádné testovací háčky) a CI ho spouští. Totéž pro `build:crazygames:full` a `build:poki`.
3. Portálové sestavení načte jediný oficiální SDK skript a v rozpočtu ~1,8 s padne na lokální adaptér, když SDK chybí nebo selže. Lokální sestavení nenačítá žádné SDK.
4. Adaptér hlásí loading start/stop, gameplay start/stop (pauza, menu, reklama, skrytá karta = stop), na CrazyGames poslouchá ztlumení portálem a CrazyGames Basic Launch reklamy nenabízí. Full Launch a Poki nabízí interstitial mezi úrovněmi a rewarded reklamu; během reklamy je zvuk ztlumený a vstup zamčený.
5. Na CrazyGames se profil ukládá přes `SDK.data` (Progress Save), jinde do `localStorage`; existující lokální postup se jednou přenese. Profil má verzi a migraci, poškozená data nespadnou.
6. Jazyk se volí z jazyků prohlížeče (podporované `en`, `cs`), jinak angličtina; volba hráče má přednost. Všechny texty šablony jsou v obou jazycích.
7. Audio: hudba a efekty mají oddělené přepínače, ztlumí se při reklamě, skryté kartě a portálovém ztlumení, efekty jsou syntetické přes Web Audio. `sounds.html` existuje jen ve vývoji (není v produkčních buildech).
8. Vibrace: přepínač v nastavení se zobrazí jen na dotykovém zařízení s `navigator.vibrate`.
9. Nastavení, pauza a denní odměna (7denní řada mincí; při úplně prvním spuštění se okno neukáže, Play vede rovnou do hry).
10. Responzivní rozložení: pozadí vyplní celou obrazovku na šířku i na výšku bez rozmazaných pruhů po stranách, herní plocha vyplní rám; ověřeno na 1920×1080, 1366×768, 844×390 a 390×844.
11. Výběr úrovní zvládne 100+ úrovní (světy/stránky), ukazuje zamčené, odemčené a dokončené úrovně s hvězdami; ověřeno se 120 úrovněmi.
12. Herní vrstva je oddělená kontraktem (host element, resize, pauza/obnovení, destroy, výsledek úrovně), který nepředpokládá DOM vykreslení; ukázková hra kreslí do `<canvas>`.
13. Nástroje úrovní: obecný řešič, generátor, ověření všech dodaných úrovní a řazení podle obtížnosti s plynulou křivkou a plánem nových prvků; hra doplní jen svou logiku. Ukázková hra je napojená a má 1 ověřenou úroveň.
14. Nástroj natočí preview videa 1920×1080 a 1080×1620 (15–20 s, MP4 H.264, začíná rovnou ve zvolené úrovni) a snímky obrazovek.
15. `docs/release/` obsahuje checklist vydání (obaly 1920×1080, 800×1200, 800×800 jen s názvem hry a nic v levém horním rohu; videa; texty formuláře; QA odpovědi; Progress Save) a šablonu textu formuláře.
16. README popisuje, jak založit novou hru krok za krokem.
17. CI (lint, typecheck, test, build všech variant, release:check, e2e) a workflow GitHub Pages spouštěné i z `release/**`.
18. V odevzdaném kódu nejsou `any`, `@ts-ignore`, `eslint-disable`, `console.log`, TODO ani mock data; Parcel Pull a Dockside zůstaly beze změny.

## Stack

Stejný jako Parcel Pull: TypeScript 7 + Vite 8, bez UI frameworku, oxlint, `node --test` přímo nad `.ts`, Playwright (Chromium + WebKit), Node podle `.nvmrc` (26, Active LTS). Struktura jednoho balíčku jako Parcel Pull, ne workspaces `api/web/e2e` ze skillu `new-project`: hra je statická stránka bez backendu (zapsat do `docs/decisions/0001-stack.md` a `LOG.md`). Three.js šablona jako závislost nemá; přidá ho až hra, která ho potřebuje.

## Struktura (hranice oblastí)

```
src/config.ts            identita hry (id pro klíče úložiště, název, jazyky, velikost světa, cesta pro Pages)
src/platform/            kontrakt platformy, lokální, CrazyGames a Poki adaptér, načtení SDK s rozpočtem
src/save/                profil a postup (verze, migrace), výběr úložiště (SDK.data / localStorage), přenos
src/i18n/                výběr jazyka, en.json, cs.json
src/audio/               hudba + efekty, ztlumení, syntetické efekty (Web Audio)
src/haptics/             vibrace
src/shell/               rám a pozadí, titulní obrazovka, výběr úrovní, nastavení, pauza, denní odměna, výsledek
src/styles/              tokeny a styly šablony
src/game/                kontrakt herní vrstvy (contract.ts) a výběr hry (index.ts)
src/demo/                ukázková hra (canvas), její úrovně a napojení na nástroje úrovní
src/dev/                 jen pro vývoj (skript zvukové stránky)
sounds.html              vývojová zvuková stránka v kořeni (jako Parcel Pull), do produkčních buildů se nedostane; hlídá to release:check
src/main.ts              start: platforma → úložiště → jazyk → audio → shell → hra
tools/levels/            obecný řešič, generátor, ověření, řazení podle obtížnosti
tools/release/           portálové buildy do složek, release:check, natáčení videí a snímků
docs/release/            checklist vydání, šablona formuláře, QA odpovědi
e2e/                     Playwright
```

## Pracovní balíčky a vlny

Počet vývojářů: 6 balíčků, nejvýš 2 souběžně. Souběžně běží jen balíčky v různých adresářích nad hotovými kontrakty z WP1. Důvod: kontrakty musí být hotové dřív, než na nich staví ostatní; dva souběžné vývojáři zkrátí dobu bez rizika konfliktů.

| Vlna | Balíček | Model | Adresáře | Závisí na |
|---|---|---|---|---|
| 1 | WP1 foundation | opus | vše kořenové, `src/config.ts`, `src/*/contract.ts`, `src/game/`, `src/main.ts` (kostra), `e2e/` (smoke), `.github/`, `docs/plan/API.md` | – |
| 2 | WP2 platform-save | opus | `src/platform/`, `src/save/` | WP1 |
| 2 | WP3 audio-i18n | sonnet | `src/audio/`, `src/haptics/`, `src/i18n/`, `src/dev/`, `sounds.html` | WP1 |
| 3 | WP4 shell | opus | `src/shell/`, `src/styles/`, `src/main.ts`, `e2e/` (shell a portálová pravidla), `docs/design/` | WP2, WP3 |
| 3 | WP5 demo-levels | opus | `src/demo/`, `src/game/index.ts`, `tools/levels/`, skripty `levels:*` v `package.json` | WP1 |
| 4 | WP6 release | sonnet | `tools/release/`, `docs/release/`, `README.md`, skripty `build:*`, `release:*`, `media:*` v `package.json`, `.github/workflows/` | WP4, WP5 |

Sdílenou konfiguraci (`package.json`, `.github/`, `vite.config.ts`, `tsconfig.json`, `playwright.config.ts`) mění WP1 a WP6; WP5 smí do `package.json` přidat jen skripty `levels:*`. Kontrakty (`src/*/contract.ts`, `docs/plan/API.md`) mění jen WP1; změna kontraktu v pozdějším balíčku jde přes manažera.

### WP1 foundation
Založí projekt (Vite 8, TS 7, oxlint, node test, Playwright, `.nvmrc`, `.editorconfig`, `.env.example` s porty), `CLAUDE.md` + `AGENTS.md`, `docs/decisions/0001-stack.md`, CI (`ci.yml`) a `pages.yml` (push do `main` i `release/**`); Dependabot ne. Skript `test` předem zahrne ověření úrovní (`tools/levels/**/*.test.ts`), aby WP5 neměnil nic mimo skripty `levels:*`. Na začátku sepíše soupis opakujících se částí Parcel Pull, Dockside Jam a Postcard Trail (co se přebírá, odkud, co ne a proč) do `docs/plan/INVENTORY.md`; Dockside čte jen přes `git show release/dockside-jam-v1.4:<cesta>` nebo čtením souborů, bez přepínání větví a bez spouštění čehokoli. Navrhne všechny kontrakty jako TS typy s krátkou dokumentací v `docs/plan/API.md`: platforma, úložiště a profil, i18n, audio, haptika, herní vrstva (renderer-agnostic: host element, resize, pause/resume, destroy, výsledek úrovně, volitelné přehrání řešení pro video), řešič (`Puzzle<State, Move>`). Kostra `main.ts`, která připojí zástupnou hru do rámu, a smoke e2e.
Kritéria: všechny kontroly projdou; kontrakty pokrývají kritéria celku 3–14 bez závislosti na DOM vykreslení hry; dev server a Playwright berou port z prostředí.

### WP2 platform-save
Adaptéry local/CrazyGames/Poki podle kontraktu, načtení SDK s rozpočtem a pádem na local, reklamy (Basic bez reklam), lifecycle události, portálové ztlumení, Progress Save přes `SDK.data`, profil s verzí, migrací a jednorázovým přenosem z `localStorage`, odolnost proti poškozeným datům a blokovanému úložišti, vývojový testovací háček ignorovaný v produkci. Unit testy proti mockům SDK.
Kritéria: kritéria celku 3, 4 (strana adaptéru), 5.

### WP3 audio-i18n
Výběr jazyka (prohlížeč → en), slovníky en/cs pro texty šablony, audio se dvěma sběrnicemi a ztlumením (reklama, skrytá karta, portál, přepínače), syntetické efekty přes Web Audio s odemčením na iOS po prvním dotyku, hudba ze souboru s volitelnou smyčkou, vibrace s detekcí podpory, `sounds.html` jen ve vývoji. Unit testy.
Kritéria: kritéria celku 6, 7, 8 (strana služeb).

### WP4 shell
Skill `ui-direction` (neutrální vzhled, který si hra přebarví tokeny; klíčová obrazovka = výběr úrovní, schválí arbitr přes manažera; snímky 1920×1080, 1366×768, 844×390, 390×844, světlý i tmavý režim, pokud ho šablona má). Rám a fullscreen pozadí (na výšku a na šířku, `object-fit: cover`, žádné rozmazané boky), titulní obrazovka, výběr úrovní (světy po 20, stránkování, zámky, hvězdy), nastavení (hudba, efekty, vibrace jen když jsou, jazyk), pauza, výsledek úrovně, denní odměna (bez okna při prvním spuštění), napojení všech služeb v `main.ts`, e2e testy portálových pravidel a obrazovek.
Kritéria: kritéria celku 4 (chování ve hře), 8, 9, 10, 11.

### WP5 demo-levels
Obecné nástroje v `tools/levels/`: řešič nad `Puzzle`, generátor (kandidáti → řešení → metriky → odstranění duplicit), řazení podle obtížnosti s plynulou křivkou a plánem zavádění nových prvků, ověření všech dodaných úrovní (`levels:verify`, spouští ho `npm test`). Ukázková hra v `src/demo/` kreslí do canvasu, ovládá se myší, dotykem i klávesnicí, implementuje `Puzzle` pro nástroje a má 1 ověřenou úroveň. Unit testy generátoru včetně řazení 120 vygenerovaných úrovní.
Kritéria: kritéria celku 12, 13.

### WP6 release
Portálové buildy do složek (`build:crazygames`, `build:crazygames:full`, `build:poki`), `release:check`, `release:package` (složka `release/<hra>-<cíl>-<datum>-<commit>/`), natáčení videí a snímků (`media:video`, `media:screens`; Playwright + ffmpeg), `docs/release/` (checklist, šablona formuláře podle `parcel-pull-balicky/crazygames-form-en.md`, QA odpovědi), README jak založit novou hru, rozšíření CI o buildy všech variant a `release:check`.
Kritéria: kritéria celku 2, 14, 15, 16, 17. `media:video` jde jen přes kontrakt přehrání řešení a nepředpokládá 2D; WebGL v headless Chromium (software rendering) zapíše do README jako známé omezení, ověří ho první 3D hra.

## Specifikace

Každý balíček založí nebo doplní `docs/specs/<oblast>/spec.md` (požadavky a ověřitelné scénáře) a `tasks.md` své oblasti podle akceptačních kritérií v `.handoff/TASK.md`; manažer je kontroluje při kontrole balíčku. Oblasti: `platform`, `save`, `i18n`, `audio`, `shell`, `game-contract`, `levels`, `release`.

## Kontrola

Každý balíček: `check.sh` v jeho worktree + relevantní e2e, reviewer na diff, u WP4 visual-reviewer. Nakonec kontrola celku skillem `handoff` (reviewer opus, QA, Codex), PR do `main`, zelené CI, nasazení Pages.
