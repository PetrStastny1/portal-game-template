# Rozhodnutí

| Datum | Otázka | Rozhodnutí | Důvod | Kdo | K potvrzení Petrem |
|---|---|---|---|---|---|
| 2026-12-08 | Stack a struktura šablony | Stejný stack jako Parcel Pull (TS 7, Vite 8, bez frameworku, oxlint, node --test, Playwright), jeden balíček místo workspaces api/web/e2e | Statická hra bez backendu; Parcel Pull je ověřený vzor a nové hry z něj mají jít rychle | manažer | ne |
| 2026-12-08 | Three.js v šabloně | Šablona Three.js neobsahuje; herní kontrakt je nezávislý na vykreslení a ukázková hra kreslí do canvasu | Hra, která 3D nepotřebuje, nemá nést 600 kB; kontrakt ověří canvas | manažer | ano |
| 2026-12-08 | Viditelnost repozitáře | Veřejný repozitář jako ostatní hry | GitHub Pages zdarma jen u veřejných repozitářů; ostatní herní repozitáře jsou veřejné | manažer | ano |
| 2026-12-08 | Ukázková hra | Jedna úroveň podle zadání; výběr úrovní se ověřuje e2e se 120 úrovněmi přes vývojový háček | Zadání říká 1 úroveň; 100+ úrovní ověří test | manažer | ano |
| 2026-12-08 | Výběr úrovní pro 100+ | Světy po 20 úrovních se stránkováním, velikost světa v `src/config.ts` | Zadání dovoluje obojí; světy dávají hře prostor pro nové prvky | manažer | ano |
| 2026-12-08 | Schválení plánu | Schváleno arbitrem s podmínkami: soupis opakujících se částí (INVENTORY.md) ve WP1, `sounds.html` v kořeni jen ve vývoji, skript `test` zahrne ověření úrovní od WP1, specifikace oblastí, video přes kontrakt přehrání řešení, bez Dependabotu | Podmínky zapracované do PLAN.md | arbitr | ne |
| 2026-12-08 | Kdo píše `docs/specs/*` | Specifikaci oblasti píše vývojář balíčku z akceptačních kritérií TASK.md, manažer ji kontroluje | Šetří kolo; kritéria v TASK.md píše manažer, spec je jejich rozpis | manažer | ne |
