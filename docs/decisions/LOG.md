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
| 2026-12-08 | Verze stacku (WP1) | Node 26.14.0, TypeScript ~7.0.2, Vite ^8.4.1, oxlint ^1.97.0, Playwright ^1.65.2; projekt z `create-vite@9.4.0` `vanilla-ts`, konfigurace podle Parcel Pull, viz `0001-stack.md` | Nejnovější stabilní verze ověřené `npm view`, Node 26 je Active LTS | vývojář WP1 | ne |
| 2026-12-08 | Reklama a zvuk v kontraktu platformy (WP1) | `requestAd` vrací jen Promise s výsledkem; volající ztlumí zvuk a zamkne vstup od žádosti do vyřízení. Signál skutečného začátku reklamy (DJ `onAdPlayback`) kontrakt nemá | Jednodušší rozhraní, pokryje i SDK bez spolehlivého `adStarted`; zvuk je ztlumený o chvíli déle (i když reklama nepřijde) | vývojář WP1 | ne |
| 2026-12-08 | Profil novější verze (WP1) | Profil s vyšší verzí, než build zná, se nečte ani nepřepíše; hráč hraje s výchozím profilem v paměti (`persistent: false`) | Starší build nesmí smazat postup z novějšího (vzor Postcard Trail) | vývojář WP1 | ne |
