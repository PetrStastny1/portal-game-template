# Soupis opakujících se částí

Podklad pro šablonu: co mají Parcel Pull (PP, vzor, `main` e545276), Dockside Jam (DJ, `release/dockside-jam-v1.4`, čteno přes `git show`) a Postcard Trail (PT, `main`) společné, odkud se to do šablony přebírá, co ne a proč. Body jdou v pořadí Petrova zadání (akceptační kritéria celku v `PLAN.md`). Cesty jsou relativní ke kořeni příslušného repozitáře. „Balíček“ je pracovní balíček šablony, který část postaví.

## 1. Stack, kontroly a CI (kritéria 1, 17)

| | |
|---|---|
| Odkud | PP `package.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `.editorconfig`, `.github/workflows/ci.yml`, `pages.yml`; DJ `.github/workflows/ci.yml`, `pages.yml`, `.env.example`, `playwright.config.ts` |
| Přebírá se | Skripty `dev`, `build`, `preview`, `lint` (`oxlint --deny-warnings src tools e2e`), `typecheck` (`tsc`), `test` (`node --test` nad `src/**/*.test.ts` a `tools/**/*.test.ts`), `test:e2e`. `tsconfig.json` z PP beze změny. Volba `base` podle `VITE_PLATFORM` z PP/DJ. Z DJ: akce připnuté na SHA, `concurrency`, `timeout-minutes`, CI i Pages spouštěné z `main` i `release/**`, nahrání reportu Playwright při chybě, `forbidOnly` v CI, komentovaný `.env.example`. |
| Nepřebírá se | Dependabot (DJ `.github/dependabot.yml`) – vyloučený zadáním. Joby `dependencies`, `secrets`, `sast` z DJ – šablona nemá produkční závislosti ani tajné údaje, přidá je hra, která je bude mít. Firefox projekt z DJ/PT – zadání chce Chromium a WebKit. `tsconfig.node.json` z DJ/PT – stačí jeden `tsconfig.json` jako v PP. Validace obsahu v `build`/`test` z PT (`validate:content`) – šablona má místo ní ověření úrovní v `npm test` (WP5). |
| Balíček | WP1 (hotovo), rozšíření CI o portálové buildy a `release:check` WP6 |

## 2. Portálové buildy a kontrola balíčku (kritérium 2)

| | |
|---|---|
| Odkud | PP `package.json` (`build:crazygames`, `build:crazygames:full`, `build:poki` do `dist/<cíl>/`), `docs/plan/PORTALS.md` (limity, ZIP z obsahu složky); `parcel-pull-balicky/` (hotová složka `NAHRAT-parcel-pull/`, ZIP pojmenovaný `<hra>-<cíl>-<datum>-<commit>`) |
| Přebírá se | Tři portálové cíle s oddělenými výstupními složkami a `VITE_CRAZYGAMES_LAUNCH=basic|full` z PP. Limity CrazyGames (index.html v kořeni, relativní cesty, ≤ 1 500 souborů, ≤ 50 MB, 20 MB pro mobil) z `PORTALS.md`. Pojmenování balíčku z `parcel-pull-balicky`. |
| Nepřebírá se | ZIP – zadání chce složku. DJ a PT build do `dist/` přepisují lokální build a nemají Full Launch – PP je úplnější. Ruční balení příkazem `zip` z `PORTALS.md` – nahradí ho `release:package` a `release:check`, které dnes žádná hra nemá. |
| Balíček | WP6 |

## 3. Načtení SDK s rozpočtem a pád na lokální adaptér (kritérium 3)

| | |
|---|---|
| Odkud | PP `src/platform/index.ts` (`createPlatform`, jeden skript, rozpočet 1,8 s na celý start, odstranění skriptu po pádu); DJ `src/platform/loadScript.ts`, `portalAdapter.ts` (`DEFAULT_INIT_TIMEOUT_MS`); PT `src/platform/portal.ts` (`connectWithinLimit`, pozdní výsledek se zahodí) |
| Přebírá se | Postup PP: lokální build SDK nenačítá, portálový vloží jediný skript, rozpočet 1,8 s na skript i `init()`, pak lokální adaptér. Z PT pravidlo, že pozdě dokončený start už žádné SDK volání nespustí. |
| Nepřebírá se | Časové limity DJ (3 s skript + 4 s init) a PT (5 s) – zadání chce ~1,8 s. Dynamický import adaptéru podle cíle z DJ zatím ne: PP s jedním statickým importem je jednodušší a velikost adaptérů je zanedbatelná; rozhodne WP2. |
| Balíček | WP2; kontrakt `src/platform/contract.ts` (`sdkStartupBudgetMs`) WP1 |

## 4. Lifecycle, reklamy a ztlumení portálem (kritérium 4)

| | |
|---|---|
| Odkud | PP `src/platform/contract.ts`, `crazygames.ts` (mapování chyb `adsDisabled`, `unfilled`, `adCooldown` na `unavailable`; Basic Launch bez reklam; `reportGameCompletedPercentage` zaokrouhlené dolů; `addSettingsChangeListener` pro `muteAudio`), `poki.ts` (`commercialBreak`, `rewardedBreak`, `measure` pro úrovně); DJ `src/platform/types.ts`, `portalAdapter.ts` (slučování opakovaných gameplay start/stop, gameplay zastavený po dobu reklamy, jediné vyřízení žádosti, limit 90 s na nedokončenou reklamu), `local.ts` (`?ads=test` simuluje reklamu v lokálním buildu); PT `src/platform/types.ts` (`rewardedAdsOffered()` známé předem, `portalAudioMuted`) |
| Přebírá se | Rozhraní PP (`supportsAd`, `requestAd` s výsledkem, `record`, celočíselný postup, ztlumení, volitelné `store`) doplněné o to, co má DJ navíc: slučování gameplay signálů, gameplay stop po dobu reklamy, žádost vyřízená právě jednou i při mlčícím SDK. Testovací háček `window.__gameTestPlatform` jen v dev buildu (z PP `__parcelTestPlatform`). Události úrovní: start, restart, výhra, prohra, odchod, žádost a výsledek reklamy. |
| Nepřebírá se | `purchase` a `PurchaseResult` z DJ – v1 ho nikdo nepoužívá. Herně specifické události (DJ `streak_changed`, `chest_opened`…, PT `question_resolved`…, PP `hint_use`) – hra si je do `GameEvent` doplní sama. `onAdPlayback` z DJ (signál skutečného začátku reklamy) – šablona ztlumí a zamkne vstup od žádosti do vyřízení, což pokryje i Poki a CrazyGames bez spolehlivého `adStarted`. `recordedEvents()` z PT – testy čtou události přes testovací háček. Režim `?ads=test` z DJ – užitečný pro ruční zkoušku, ale e2e ho nepotřebuje díky háčku; WP2 ho může přidat do lokálního adaptéru bez změny kontraktu. |
| Balíček | WP2 (adaptéry), WP4 (chování ve hře: pauza, menu, skrytá karta, zámek vstupu); kontrakt WP1 |

## 5. Uložení postupu a Progress Save (kritérium 5)

| | |
|---|---|
| Odkud | PP `src/game/storage.ts` (`useSaveStore`: jednorázový přenos z `localStorage` do `SDK.data`, profil zapsaný jako poslední, aby se přerušený přenos zopakoval; čtení při blokovaném úložišti; `navigator.locks` proti souběžným kartám), `src/platform/crazygames.ts` (`dataModule`: `dataModuleDisabled` → zůstává `localStorage`); DJ `src/platform/localStore.ts` (`localStorage` otevřené až uvnitř volání, protože už samotné čtení `window.localStorage` v iframe může vyhodit), `src/game/meta/types.ts` (`PROFILE_KEY`, `PROFILE_VERSION`); PT `src/game/storage/sectionStore.ts` (data novější verze se nepřepíší, poškozená data → výchozí hodnota, oznámení o nedostupném úložišti jednou) |
| Přebírá se | Jeden verzovaný profil pod `<id>.profile`, migrace po verzích, přenos z PP, líné otevření `localStorage` z DJ, ochrana dat z novější verze a poškozených dat z PT, příznak `persistent` pro upozornění hráče. Herně specifická data jako vlastní část profilu s parserem hry. |
| Nepřebírá se | Převody starých klíčů a verzí PP (`parcel-pull.campaign`, `legacyLevelIds`) – patří jen PP. Rozdělení na sekce z PT – jeden profil stačí a je jednodušší na přenos. Uložený rozehraný pokus (`run` v PP, `AttemptState` v DJ) – herně specifický, hra ho uloží ve své části profilu. Ekonomika DJ (truhly, úkoly, sbírky, vylepšení) a nápovědy PP – herně specifické. |
| Balíček | WP2; kontrakt `src/save/contract.ts` WP1 |

## 6. Jazyk a texty (kritérium 6)

| | |
|---|---|
| Odkud | PP `src/i18n/index.ts` (`browserLanguage` projde všechny jazyky prohlížeče, `translate` s `{placeholder}`), `en.json`, `cs.json`, `i18n.test.ts`; DJ `src/i18n/index.ts` (jmenné prostory, plurály přes `Intl.PluralRules`, `createTranslator`) |
| Přebírá se | Volba jazyka z PP (všechny jazyky prohlížeče, jen primární část, jinak angličtina; volba hráče má přednost), typované klíče z `en.json`, test shodných klíčů. Plurály z DJ, pokud je šablona potřebuje (počty mincí, úrovní). |
| Nepřebírá se | Vnořené jmenné prostory DJ – zavedené kvůli osmi souběžným balíčkům, šablona s plochými klíči vystačí. `LocalizedText` v datech DJ – šablona nemá obsahová data. |
| Balíček | WP3; kontrakt `src/i18n/contract.ts` WP1 |

## 7. Zvuk (kritérium 7)

| | |
|---|---|
| Odkud | PP `src/game/audio.ts` (sběrnice master/hudba/efekty, efekty syntetizované ve Web Audio, hudba ze souboru až po prvním přehrání), `src/dev/sounds.ts` + `sounds.html` (vývojová zvukovka), `tools/audio/encode.sh`, e2e `ios-audio.spec.ts` (odemčení na iOS); DJ `src/game/feedback/index.ts`, `levels.ts` (`MuteReasons`: reklama, skrytá karta, portál, přepínače; plynulé prolínání hudby), `synth.ts`, `cues.ts` |
| Přebírá se | Struktura PP: dvě sběrnice, syntetické efekty, `sounds.html` jen v dev serveru. Z DJ důvody ztlumení jako samostatné příznaky a odemčení kontextu až při prvním vstupu hráče. |
| Nepřebírá se | Konkrétní zvuky PP a DJ (magnety, trajekty) – šablona má neutrální sadu. `AudioState` pro diagnostiku z DJ – e2e ho nepotřebují. `encode.sh` – hudbu dodá hra. |
| Balíček | WP3; kontrakt `src/audio/contract.ts` WP1 |

## 8. Vibrace (kritérium 8)

| | |
|---|---|
| Odkud | PP `src/main.ts` (`canVibrate`: `navigator.vibrate` a dotykové zařízení, přepínač jen tehdy), `src/game/storage.ts` (preference `vibration`); DJ `src/game/feedback/index.ts` (`vibrate` injektované pro testy) |
| Přebírá se | Detekce podpory a přepínač jen tam, kde vibrace jsou; vibrace jako vlastní malá služba. |
| Nepřebírá se | Konkrétní vzory vibrací her. |
| Balíček | WP3 (služba), WP4 (přepínač); kontrakt `src/haptics/contract.ts` WP1 |

## 9. Nastavení, pauza a denní odměna (kritérium 9)

| | |
|---|---|
| Odkud | PP `src/game/daily.ts` (7denní řada `[10, 15, 20, 25, 30, 40, 100]`, místní datum, přerušená řada začíná znovu, posunuté hodiny), `src/main.ts` (okna `pause`, `settings`, `daily`; `firstVisit` – při úplně prvním spuštění se okno neukáže), `src/ui/dialog.ts`; DJ `src/ui/pause.ts`, `settings.ts`, `rewards.ts`, `src/app/clock.ts` (`?now=` jen v dev buildu); PT `src/ui/daily.ts`, `settings.ts` |
| Přebírá se | Logika denní odměny a pravidlo prvního spuštění z PP, nativní `<dialog>` s návratem fokusu z PP, nastavitelný čas pro testy z DJ (jen dev). |
| Nepřebírá se | Truhly, série, nápovědy za mince (PP), týdenní úkoly a obchod (DJ) – herně specifické. |
| Balíček | WP4 (okna), WP2 (stav denní odměny v profilu); kontrakt `SaveService.dailyOffer/claimDaily` WP1 |

## 10. Rám, pozadí a responzivní rozložení (kritérium 10)

| | |
|---|---|
| Odkud | PP `src/ui/scene.ts` (`sceneRect`, `panelRect`, `gameLayout`: pozadí na šířku a na výšku, herní plocha v panelu), `src/styles/tokens.css`, `game.css`, `src/assets/bg-l.webp`, `bg-p.webp`, e2e `backdrop.spec.ts`; DJ `src/ui/shellScale.ts` (shell roste s oknem), `src/ui/game/rotatePrompt.ts` (výzva k otočení), `src/styles/tokens.css`; PT `src/ui/titleScene.ts` |
| Přebírá se | Dvě varianty pozadí podle orientace s `object-fit: cover`, rám s herní plochou, tokeny jako jediný zdroj barev a rozměrů. Měřítko shellu z DJ podle návrhu WP4. |
| Nepřebírá se | Rozmazané boky na širokých oknech z PP (`widestCover`) – zadání je výslovně nechce. Výpočet panelu podle konkrétní grafiky PP. Výzva k otočení z DJ – herně specifická (DJ potřebuje výšku), hra ji může doplnit. |
| Balíček | WP4; kostra rámu `src/main.ts` WP1 |

## 11. Výběr úrovní pro 100+ (kritérium 11)

| | |
|---|---|
| Odkud | PP `src/main.ts` (okno `levels`, zámky, hvězdy `starRating` v `src/ui/dialog.ts`, `unlockedLevel`); DJ `src/ui/map.ts`, `voyage.ts` (24 přístavů po 20 úrovních); PT `src/ui/levels.ts` |
| Přebírá se | Lineární odemykání a hvězdy z PP, rozdělení na světy po 20 z DJ (velikost světa v `src/config.ts`). |
| Nepřebírá se | Mapa přístavů DJ a Evropy PT – herní grafika. |
| Balíček | WP4 |

## 12. Herní vrstva (kritérium 12)

| | |
|---|---|
| Odkud | PP `src/game/logic/game.ts` (deterministická pravidla bez DOM), `src/game/render/board.ts` (DOM vykreslení); DJ `src/ui/game/screen.ts` (`mountGameScreen` s událostmi), `src/game/render/`; PT `src/app/gameController.ts` |
| Přebírá se | Oddělení stavu od vykreslení a volání `gameplayStart/Stop`, výsledek úrovně hlášený obalu. |
| Nepřebírá se | V PP je herní obrazovka propletená s obalem v `src/main.ts`; DJ (`mountGameScreen`) a PT (`gameController.ts`) ji oddělují, ale počítají s vykreslením do DOM. Šablona zavádí nový kontrakt `src/game/contract.ts`: host element, služby, `resize` s pixel ratio, pauza, destroy; nepředpokládá DOM, aby na něm šla 3D hra na Three.js. |
| Balíček | WP1 (kontrakt, zástupná hra), WP5 (ukázková hra v canvasu) |

## 13. Nástroje úrovní (kritérium 13)

| | |
|---|---|
| Odkud | PP `tools/solver/solve.ts` (BFS, počet nejkratších řešení), `candidates.ts`, `campaign.ts` (fáze nových prvků s výukovými úrovněmi), `generate*.ts`; DJ `tools/solver/explore.ts` (celý graf stavů, metriky P, K, risky states, limit stavů), `fingerprint.ts` (stejná hádanka po zrcadlení, otočení a přebarvení), `tools/generator/` (pásma obtížnosti, ústupky), `tools/report/verify.ts`, `certify.ts` (`levels:verify` v CI ve workerech) |
| Přebírá se | Obecné jádro: řešič nad grafem stavů s limitem, metriky obtížnosti, otisk proti duplicitám, ověření všech dodaných úrovní v `npm test`, plán zavádění prvků z PP. Rozhraní `Puzzle<State, Move>` + `LevelGame` v `tools/levels/contract.ts`. |
| Nepřebírá se | Herně specifické metriky (DJ fronta trajektu, P při náhodné hře; PP magnety), pevně vybrané seedy kampaně PP, pásma a ústupky DJ z `bands.json`. Report `levels.md` z DJ – může přidat WP5, kontrakt to nepotřebuje. |
| Balíček | WP5; kontrakt WP1 |

## 14. Videa a snímky (kritérium 14)

| | |
|---|---|
| Odkud | `parcel-pull-balicky/` (videa 1920×1080 a 1080×1620, snímky); DJ e2e `release-screens.spec.ts` (snímky v pěti velikostech přes Playwright, jen se `SCREENS=1`) |
| Přebírá se | Velikosti videí z balíčku PP, snímky přes Playwright mimo běžný běh z DJ. |
| Nepřebírá se | Videa PP vznikla ručně, nástroj žádná hra nemá. Šablona natáčí přes `GameInstance.playSolution`, nezávisle na vykreslení. |
| Balíček | WP6 |

## 15. Podklady k vydání (kritérium 15)

| | |
|---|---|
| Odkud | `parcel-pull-balicky/crazygames-form-en.md`, `obaly/` (1920×1080, 800×1200, 800×800); PP `docs/plan/PORTALS.md` (Progress Save, Basic → Full Launch, pravidla obalů) |
| Přebírá se | Šablona textu formuláře, rozměry a pravidla obalů, postup Progress Save a Basic/Full Launch. |
| Nepřebírá se | Texty a grafika PP. |
| Balíček | WP6 |

## 16. README a založení nové hry (kritérium 16)

| | |
|---|---|
| Odkud | PP `README.md` (spuštění, ověření, `E2E_PORT`), DJ `CLAUDE.md` (příkazy, struktura, kontrakty a vlastníci) |
| Přebírá se | Struktura README PP, tabulka kontraktů a hranic z DJ do `AGENTS.md`. |
| Nepřebírá se | `PARCEL_TEST_SINGLE_PROCESS` z PP – řeší jedno konkrétní prostředí. |
| Balíček | WP1 (základ README a AGENTS.md), WP6 (postup založení nové hry) |

## Co má Dockside Jam navíc oproti Parcel Pull

| Co | Kde v DJ | V šabloně |
|---|---|---|
| Společná vrstva adaptérů: slučování gameplay, gameplay stop během reklamy, žádost vyřízená jednou, limit nedokončené reklamy | `src/platform/portalAdapter.ts` | Ano, jako povinnost adaptéru v kontraktu (WP2) |
| Líné otevření `localStorage` (iframe s blokovaným úložištěm) | `src/platform/localStore.ts` | Ano (WP2) |
| Lokální simulace reklam `?ads=test` | `src/platform/local.ts` | Volitelně (WP2), kontrakt to nevyžaduje |
| Akce připnuté na SHA, `concurrency`, timeouty, CI z `release/**`, report při chybě | `.github/workflows/` | Ano (WP1) |
| Audit závislostí, gitleaks, semgrep | `.github/workflows/ci.yml` | Ne, viz bod 1 |
| Dependabot | `.github/dependabot.yml` | Ne, vyloučeno zadáním |
| Plurály v textech | `src/i18n/index.ts` | Podle potřeby WP3 |
| Důvody ztlumení jako příznaky, prolínání hudby | `src/game/feedback/levels.ts` | Důvody ano (kontrakt `MuteReason`), prolínání podle WP3 |
| Nastavitelný čas `?now=` jen v dev buildu | `src/app/clock.ts` | Ano pro testy denní odměny (WP4) |
| Měřítko shellu podle okna | `src/ui/shellScale.ts` | Podle návrhu WP4 |
| Výzva k otočení zařízení | `src/ui/game/rotatePrompt.ts` | Ne, herně specifické |
| Obsah v datech s validací na hranici | `src/content/load.ts`, `validate.ts` | Ne, šablona nemá obsahová data; úrovně ověřuje WP5 |
| Otisk úrovně proti duplicitám, certifikace úrovní v CI | `tools/solver/fingerprint.ts`, `tools/report/` | Ano, obecně (`LevelGame.fingerprint`, `levels:verify`, WP5) |
| Meta vrstva (truhly, úkoly, sbírky, vylepšení, nákupy) | `src/game/meta/` | Ne, herně specifické |
| Snímky pro vizuální kontrolu přes Playwright | `e2e/release-screens.spec.ts` | Ano (`media:screens`, WP6) |
