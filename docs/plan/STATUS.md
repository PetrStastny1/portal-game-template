# Stav

Větev: `release/portal-game-template-v1`. Plán: `docs/plan/PLAN.md`.

| Balíček | Stav | Poznámka |
|---|---|---|
| Plán | schválen arbitrem | |
| WP1 foundation | hotovo, mergnuto | review 2 kola, nálezy opraveny |
| WP2 platform-save | hotovo, mergnuto | review 1 kolo bez blocker/major |
| WP3 audio-i18n | hotovo, mergnuto | review: 1 major opraven (404 hudby), 1 neplatný |
| WP4 shell | běží | |
| WP5 demo-levels | běží | |
| WP6 release | čeká | WP4, WP5 |

## Blokované
- Založení repozitáře na GitHubu (`gh repo create`) i push `main` zablokoval systém oprávnění Claude Code. Repozitář existuje jen lokálně; práce pokračuje lokálně, na konci je potřeba, aby repo založil Petr.

## Otevřené body (minor)
- WP2: výběr v `src/platform/index.ts` (lokální adaptér, dev háček) nemá unit test; ověří e2e WP4 a `release:check`.
- WP3: test „every effect“ má pevný seznam efektů místo `Object.keys(effectRecipes)`.
- WP3: po `NotSupportedError` zůstane hudba vypnutá do konce relace.
- WP3: `unlock()` musí shell volat při každém gestu (iOS stav `interrupted`), ne jen při prvním.
