# Co se změnilo
Nový repozitář se společnou šablonou pro portálové hry (CrazyGames Basic/Full, Poki): nová hra = zkopírovat šablonu, doplnit herní logiku, úrovně a grafiku. Obsahuje ukázkovou hru (klouzačka na canvasu, 1 úroveň), která projde CI i buildem pro CrazyGames. Plán `docs/plan/PLAN.md`, stav `docs/plan/STATUS.md`, rozhodnutí `docs/decisions/LOG.md`, API `docs/plan/API.md`, postup nové hry `README.md`, vydání `docs/release/CHECKLIST.md`.

# Rozhodnutí k potvrzení Petrem
- Three.js v šabloně není (přidá ho až 3D hra); herní kontrakt nezávisí na vykreslení.
- Veřejný repozitář.
- Ukázková hra: klouzačka (kotouč do zdi, tlačítko + dveře), 1 úroveň; výběr 100+ úrovní ověřen e2e se 120 úrovněmi.
- Výběr úrovní: světy po 20 se stránkováním; jen světlý vzhled bez tmavého režimu (výběr úrovní schválil arbitr).
- Šablona nemá hudbu; hra doplní `public/audio/` a mapu `musicFiles`.
- Poki `init()` odmítnuté (adblock) → hra jede bez SDK.
- 5 mincí za hvězdu nad dosavadní maximum; interstitial při každé „Další úrovni“ (jen Full Launch a Poki); okno denní odměny jde zavřít bez vyzvednutí.
- `release:check`: chyba nad 50 MB celkem, varování nad 20 MB (přísnější než CrazyGames).
- Přihlášení do CrazyGames během hry: SDK stránku znovu načte (ověřeno jen v dokumentaci).

# Co šablona obsahuje
- Adaptéry CrazyGames a Poki: SDK s rozpočtem 1,8 s a pádem na lokální režim, reklamy (Basic bez reklam), loading a gameplay start/stop, ztlumení portálem, Progress Save přes `SDK.data` s přenosem z `localStorage`.
- Profil s verzí a migrací, odolný vůči poškozeným datům, souběhu karet a přidání úrovní.
- Jazyk en/cs podle prohlížeče, záloha en.
- Audio: hudba a efekty s oddělenými přepínači, ztlumení při reklamě, skryté kartě a portálu, syntetické efekty přes Web Audio; `sounds.html` jen ve vývoji.
- Vibrace jen na dotykových zařízeních.
- Titul, výběr úrovní, nastavení, pauza, výsledek s hvězdami, denní odměna (ne při prvním spuštění), chyba startu; pozadí přes celou obrazovku na šířku i výšku, herní plocha vyplní rám.
- Herní kontrakt nezávislý na vykreslení (host, resize s pixel ratio, pauza, destroy, přehrání řešení).
- Nástroje úrovní: řešič, generátor, řazení s plynulou křivkou, plán zavádění prvků, `levels:verify` (v `npm test`), `levels:check`.
- Buildy pro portály jako složky, `release:check`, `release:package`, `media:video` (1920×1080 a 1080×1620, 15–20 s, H.264), `media:screens`.
- CI (lint, typecheck, test, build, portálové buildy, `release:check`, e2e Chromium + WebKit) a GitHub Pages z `main` i `release/**`.

# Akceptační kritéria celku
| # | Kritérium | Jak ověřeno | Výsledek |
|---|---|---|---|
| 1 | Kontroly lokálně i v CI | `check.sh`, CI | splněno |
| 2 | Portálové složky + `release:check` | lokálně, CI | splněno |
| 3 | SDK s rozpočtem a pádem na lokální režim | unit testy, QA (blokované a zaseknuté SDK) | splněno |
| 4 | Lifecycle, reklamy, Basic bez reklam | unit testy, e2e se záznamovou platformou | splněno (skutečná SDK neověřena) |
| 5 | Progress Save, profil | unit testy včetně dvou karet | splněno |
| 6 | Jazyk | unit, e2e, QA | splněno |
| 7 | Audio | unit, e2e | splněno |
| 8 | Vibrace | e2e, QA (simulace) | splněno |
| 9 | Nastavení, pauza, denní odměna | e2e, QA | splněno |
| 10 | Responzivní rám a pozadí | e2e na 4 velikostech, vizuální kontrola | splněno |
| 11 | Výběr 100+ úrovní | e2e se 120 úrovněmi | splněno |
| 12 | Herní kontrakt bez DOM | review, canvasová ukázka, e2e pixel ratio | splněno |
| 13 | Nástroje úrovní | unit testy, `levels:check` | splněno |
| 14 | Videa a snímky | QA: ffprobe 1920×1080 a 1080×1620, 16,5 s, H.264 | splněno |
| 15 | Checklist vydání | review | splněno |
| 16 | README pro novou hru | dvakrát nanečisto v kopii včetně e2e | splněno |
| 17 | CI a Pages | CI tohoto PR, nasazení Pages | viz komentář s výsledkem |
| 18 | Čistý kód, vzorové hry beze změny | review | splněno (výjimka: `console.log` jako CLI výstup v `tools/release`) |

# Kontroly
- Každý balíček (WP1–WP6): `check.sh`, reviewer, u shellu vizuální kontrola; blocker a major opraveny.
- Kontrola celku: reviewer (opus), QA, Codex; 6 major opraveno (README a e2e pro novou hru, odemčení po přidání úrovní, souběh karet, `srcset` a další přípony v `release:check`, regenerace úrovní v `npm test`). Opakovaná kontrola bez blocker a major.

# Nové závislosti
Jen vývojové: vite, typescript, oxlint, @playwright/test, @types/node.

# Co ověřené není
- Skutečná SDK CrazyGames a Poki (reklamy, Progress Save, ztlumení, přihlášení) – ověřit v CrazyGames Preview a Poki Inspector.
- Natáčení videa z WebGL v headless Chromiu – ověří první 3D hra.
- Vibrace a iOS Safari na skutečném zařízení.

# Otevřené body (minor)
Seznam v `docs/plan/STATUS.md`, mimo jiné: `levels:check` neběží v CI; po selhání startu se nezruší rozdělaná instance hry; portálový build obsahuje i adresu druhého portálu; nástroje pro média nejdou spustit souběžně s `npm run dev`; drobnosti vzhledu (okno nastavení na titulu, šipka výběru jazyka, chybové okno na šířku).



# Doplněk 2026-12-08: Petrova rozhodnutí po zamítnutí Parcel Pull
- Interstitial ve výchozím nastavení: ne po úrovních 1–5, nejvýš 1× za 3 přechody „Next level“, nejdřív 180 s od předchozí žádosti, nikdy po prohře; hra přepíše v `gameConfig.interstitial` (a2d11c6, c744d84).
- Denní odměna se při zavření okna (křížek, Esc, klik mimo) připíše (a2d11c6).
- Checklist a README: povinné srovnání vzhledu s 10 nedávno schválenými hrami ze stejné kategorie (`docs/design/COMPARISON.md`) a pravidla vzhledu jako kontrolní body (a2d11c6).
- Úvodní obrazovka: volitelný háček `createTitleScene` pro scénu hry, velké Play, ikonová tlačítka, bez statistik; nízká obrazovka na šířku se vejde (01b7e4f, e0ce6b9).
- Kontroly: review bez blocker/major (minory opraveny), CI zelené na e0ce6b9, Pages nasazené.
