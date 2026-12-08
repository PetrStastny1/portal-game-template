# Stav

Větev: `release/portal-game-template-v1`. Plán: `docs/plan/PLAN.md`.

| Balíček | Stav | Poznámka |
|---|---|---|
| Plán | schválen arbitrem | |
| WP1 foundation | hotovo, mergnuto | review 2 kola, nálezy opraveny |
| WP2 platform-save | hotovo, mergnuto | review 1 kolo bez blocker/major |
| WP3 audio-i18n | hotovo, mergnuto | review: 1 major opraven (404 hudby), 1 neplatný |
| WP4 shell | v kontrole | vzhled schválen arbitrem |
| WP5 demo-levels | hotovo, mergnuto | review: 1 major opraven (nástroje importovaly hru) |
| WP6 release | čeká | WP4, WP5 |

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
