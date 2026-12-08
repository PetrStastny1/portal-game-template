# Stav

Větev: `release/portal-game-template-v1`. Plán: `docs/plan/PLAN.md`.

| Balíček | Stav | Poznámka |
|---|---|---|
| Plán | schválen arbitrem | |
| WP1 foundation | hotovo, mergnuto | review 2 kola, nálezy opraveny |
| WP2 platform-save | hotovo, mergnuto | review 1 kolo bez blocker/major |
| WP3 audio-i18n | hotovo, mergnuto | review: 1 major opraven (404 hudby), 1 neplatný |
| Kontrola celku | hotovo | reviewer (opus), QA, Codex; 6 major opraveno ve `wp/release-fixes`, opakovaná kontrola bez blocker/major |
| WP4 shell | hotovo, mergnuto | review: 2 major + 1 opraveny; vizuální kontrola jen minor |
| WP5 demo-levels | hotovo, mergnuto | review: 1 major opraven (nástroje importovaly hru) |
| WP6 release | hotovo, mergnuto | review: 1 major opraven (README nové hry) |

## Blokované
- Repozitář založil Petr, ale na GitHubu chybí výchozí větev pro PR a GitHub Pages nejsou zapnuté (deploy hlásí 404). Příkazy pro Petra předané řediteli. Do té doby nejde otevřít PR.

## Otevřené body (minor)
- WP2: výběr v `src/platform/index.ts` (lokální adaptér, dev háček) nemá unit test; ověří e2e WP4 a `release:check`.
- WP3: test „every effect“ má pevný seznam efektů místo `Object.keys(effectRecipes)`.
- WP3: po `NotSupportedError` zůstane hudba vypnutá do konce relace.
- WP3: `unlock()` musí shell volat při každém gestu (iOS stav `interrupted`), ne jen při prvním.
- WP5: plynulost křivky hlídá jen unit test na ukázkové hře, `levels:verify` ji neověřuje.
- WP5: test shody `levels.json` s generátorem generuje celou kampaň při každém `npm test` (u 100+ úrovní pomalé).
- WP5: `src/demo/index.ts` má ~300 řádků, kontraktové části nejsou oddělené od logiky dema.
- WP5: smoke test `playSolution` ověřuje jen, že nehodí chybu (výhru ověřuje `demo.spec.ts`).
- WP5: hlídač importů v `tools/levels` nezachytí tranzitivní import hry.
- WP4 vizuální: okno nastavení na desktopu nechává prosvítat titulní panel a tlačítko Play pod sebou.
- WP4 vizuální: šipka nativního výběru jazyka se dotýká textu.
- WP4 vizuální: chybové okno na telefonu na šířku má popis na střed a tlačítko vedle něj.
- WP4: změna `devicePixelRatio` je ověřená jen podstrčenou událostí; `today` se určuje jednou při startu (přes půlnoc až po načtení).
- WP4: během interstitialu je `currentLevel` ještě nastavené (nástroje videí reklamy nevolají).
- WP6: `release:check` čte jen `.html/.css/.js/.mjs` a absolutní cesty jen v literálech (ne `.svg`, `.json`, skládané cesty).
- WP6: cílová délka videa 15,6 s má malou rezervu nad 15 s (skript délku ověřuje a selže).
- WP6: překlep ve formátování `tools/release/dev-server.ts` (`=spawn`).
- Celek: `levels:check` neběží v CI (doplnit krok do `ci.yml`).
- Celek: šablona při selhání po `game.create` nevolá `destroy` první instance; `destroy` hry šablona nevolá vůbec.
- Celek: portálový build obsahuje i adresu a adaptér druhého portálu (načítá se jen jeden).
- Celek: klíč i18n `title` se nepoužívá (název bere `gameConfig.name`).
- Celek: Vite odmítne druhý dev server ve stejném adresáři; `media:*` a e2e nejdou s běžícím `npm run dev`, hláška nástroje je zavádějící.
- Celek: nástroje `tools/release` píšou přes `console.log` (CLI výstup); desetinná verze profilu se bere jako novější.
- Celek: povolené hosty `release:check` jsou natvrdo v nástroji; JSON regex běží i na `.js`.
- Celek: `media:*` při chybě vypíší celý stack trace.
- Celek: vizuální minor (okno nastavení na titulu, šipka výběru jazyka, chybové okno na šířku).
