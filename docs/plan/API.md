# Kontrakty mezi oblastmi

Normativní jsou typy v souborech `contract.ts`; tento dokument popisuje, kdo je implementuje, kdo je volá a co musí platit mezi nimi. Kontrakty mění jen WP1, v pozdějších balíčcích jen přes manažera. Implementace (`index.ts` a další soubory oblasti) patří balíčku oblasti podle `PLAN.md`.

## Konfigurace hry

`src/config.ts` exportuje `gameConfig` (`id`, `name`, `languages`, `levelsPerWorld`, `pagesBase`) a typ `Language` odvozený z `languages`. Soubor nepoužívá API prohlížeče ani Vite, protože ho čte i `vite.config.ts`. Nová hra mění nejdřív tento soubor; `src/config.test.ts` hlídá tvar hodnot.

- `id` je předpona všech klíčů úložiště (`<id>.profile`). Po vydání se nesmí měnit.
- `languages[0]` je záložní jazyk.
- `interstitial.afterLevel`: žádná reklama po vyhrané úrovni do tohoto čísla. Četnost reklam řídí portál, šablona nemá vlastní časovač.
- `pagesBase` je `/<název repozitáře>/`. Build bez `VITE_PLATFORM` ho použije jako `base`, portálové buildy mají `./`.

Proměnné buildu (`src/env.d.ts`): `VITE_PLATFORM` = `local` (výchozí) | `crazygames` | `poki`, `VITE_CRAZYGAMES_LAUNCH` = `basic` | `full`.

## Platforma

Typy: `src/platform/contract.ts`. Implementace: WP2. Volá: `src/main.ts` a shell (WP4).

`src/platform/index.ts` exportuje `createPlatform(): Promise<Platform>`.

- Bez `VITE_PLATFORM` (lokální build, Pages, dev) vrátí lokální adaptér a nenačte žádné SDK. Lokální adaptér: `id: 'local'`, `supportsAd` false pro oba druhy, `requestAd` vrátí `unavailable`, `watchPortalMute` jednou `false`, `store` chybí.
- Portálový build vloží jediný oficiální skript SDK a na skript i `init()` dohromady čeká nejvýš `sdkStartupBudgetMs` (1 800 ms). Když skript selže, SDK chybí, `init()` selže, CrazyGames hlásí prostředí `disabled` nebo rozpočet vyprší, vrátí lokální adaptér a skript odstraní. Pozdě dokončený start už žádné volání SDK nespustí.
- V dev buildu (`import.meta.env.DEV`) vrátí `window.__gameTestPlatform`, pokud ho test nastavil. Produkční build tuto větev neobsahuje.

Povinnosti adaptéru:

- `loadingStart` / `loadingStop`: CrazyGames `game.loadingStart/Stop`, Poki `gameLoadingFinished` při `loadingStop`. Gameplay signály před `loadingStop` adaptér podrží a pošle až po něm.
- `gameplayStart` / `gameplayStop`: opakované volání bez opačného se slučuje. Po dobu otevřené žádosti o reklamu je gameplay u portálu zastavený; po vyřízení adaptér pošle stav, o který hra požádala naposledy.
- `supportsAd(kind)`: známé předem. CrazyGames Basic Launch (`VITE_CRAZYGAMES_LAUNCH=basic`) a lokální adaptér: `false` pro oba druhy. CrazyGames Full Launch a Poki: `true`.
- `requestAd(kind)`: Promise se vyřídí právě jednou; pozdní nebo opakované signály SDK se zahodí. SDK, které neodpoví, ukončí limit adaptéru výsledkem `error`. Když `supportsAd(kind)` je false, vrátí hned `unavailable` a SDK nevolá. Odměnu dává jen `completed`.
- `watchPortalMute(listener)`: zavolá listener hned se stavem a pak při každé změně (CrazyGames `game.settings.muteAudio` a `addSettingsChangeListener`). Vrací odhlášení.
- `record(event)`: CrazyGames ho ignoruje, Poki mapuje události úrovní na `measure('level', <číslo>, start|complete|fail|restart|exit)`. Lokální adaptér ho ignoruje.
- `reportProgress(percentage)`: CrazyGames `game.reportGameCompletedPercentage(Math.floor(percentage))`, pokud SDK funkci má. Ostatní ignorují.
- `store`: CrazyGames `SDK.data`, pokud je zapnutý Progress Save; SDK hlásí `dataModuleDisabled`, když ne, a pak `store` chybí.

Povinnosti volajícího (shell, WP4):

- `loadingStart` na začátku startu, `loadingStop`, jakmile je titulní obrazovka použitelná.
- Gameplay je u portálu spuštěný jen tehdy, když hra hlásí `gameplayStart` a zároveň není otevřená pauza, okno, reklama ani skrytá karta.
- Od volání `requestAd` do jeho vyřízení: `AudioService.setMuted('ad', true)`, hra v pauze (`GameInstance.pause`) a vstup zamčený. Interstitial jen mezi úrovněmi, rewarded jen na hráčovo kliknutí.
- `record` při začátku, restartu, výhře, prohře a opuštění úrovně a u reklam; `reportProgress` po každé první výhře úrovně (`dokončené / levelCount * 100`).

## Úložiště a profil

Typy: `src/save/contract.ts`. Implementace: WP2. Volá: `src/main.ts`, shell, herní služba `storage`.

`src/save/index.ts` exportuje `createSave<GameData>(options: SaveOptions<GameData>): SaveService<GameData>`.

- Profil leží pod klíčem `<gameConfig.id>.profile` jako JSON `Profile<GameData>`. S `portalStore` (`Platform.store`) se ukládá tam, jinak do `localStorage`. `localStorage` se otevírá až uvnitř volání, protože už samotné čtení `window.localStorage` v iframe s blokovaným úložištěm může vyhodit.
- Přenos: když je `portalStore` prázdný a v `localStorage` profil je, jednou ho zkopíruje. Přenos, který selže, se při dalším startu zopakuje; `localStorage` zůstává beze změny.
- Verze: `profileVersion`. Starší profil projde migracemi po verzích. Profil novější verze se nečte ani nepřepíše (hráč dostane výchozí profil v paměti, `persistent: false`).
- Poškozená data (neplatný JSON, špatné typy) nespadnou: neplatné části se nahradí výchozími hodnotami, platné zůstanou. `codec.parse` dostane uloženou část `game` a nikdy nevyhodí.
- `SaveOptions` dodá `src/main.ts`: `betterScore` převezme z `game.betterScore` (definované jen v `GameDefinition`), `levelCount` je počet úrovní ve výběru (`game.levelCount`, v dev `__gameTestLevelCount`). Při čtení je `unlockedLevel` vyšší z uložené hodnoty a úrovně za nejvyšší vyhranou, oříznuté na `levelCount` aktuální hry (po přidání úrovní se odemkne další za poslední vyhranou).
- Výchozí profil: všechna nastavení zapnutá, `language` chybí, `results` prázdné, `unlockedLevel: 1`, `coins: 0`, `firstVisit` = `options.today`, `game` = `codec.initial()`. `fresh` je `true`, když profil nebyl nalezen, a také když úložiště nejde přečíst (o dřívějším profilu nic nevíme).
- Každá změna se hned zapíše. Když zápis selže, změna platí v paměti a `persistent` je `false`.
- Víc karet: každá změna se aplikuje na profil, jak je právě uložený, takže nepřepíše, co mezitím uložila jiná karta. `profile` se obnoví jen změnou.
- Přihlášení a odhlášení na CrazyGames načte stránku znovu (SDK), šablona na ně nereaguje; podrobně `docs/specs/save/spec.md`, R10.
- `recordWin`: hvězdy se drží nejvyšší, skóre nejlepší podle `betterScore`, `unlockedLevel` nejméně `level + 1`, ale nejvýš `levelCount`.
- Denní odměna: `dailyRewardCoins` (7 dní). `dailyOffer(today)`: když byla poslední odměna včera, nabízí další den řady (po 7. dni zase 1.); když dnes nebo „v budoucnu“ (posunuté hodiny), `claimable: false`; jinak den 1. `claimDaily` připíše mince a vrátí je, podruhé týž den vrátí 0. Okno se neukáže v den `firstVisit` (shell).

## Texty a jazyk

Typy: `src/i18n/contract.ts`. Implementace: WP3. Volá: shell, herní služba `text`.

- `en.json` určuje klíče (`MessageKey`), `cs.json` má přesně stejné klíče (hlídá `src/i18n/catalog.test.ts`). Klíče jsou ploché, `camelCase`. Hra přidává vlastní klíče do obou souborů.
- `src/i18n/index.ts` exportuje `chooseLanguage: ChooseLanguage` a `createI18n(language: Language): I18n`.
- `chooseLanguage(saved, [platform.language, …navigator.languages])`: uložená volba hráče, jinak první podporovaný jazyk prohlížeče (jen primární část, `cs-CZ` → `cs`), jinak `gameConfig.languages[0]`. Funkce sama na `navigator` nesahá.
- `translate(key, values)` doplní `{name}` z `values`; neznámý zástupný symbol nechá beze změny.
- Množná čísla se neřeší: texty se formulují bez skloňování podle čísla, tak aby holé číslo sedělo ve všech jazycích („Mince: 20“, `Coins: {coins}`), ne „20 mincí“.

## Zvuk

Typy: `src/audio/contract.ts`. Implementace: WP3. Volá: shell, herní služba `sound`.

`src/audio/index.ts` exportuje `createAudio(musicBaseUrl: string): AudioService` (`musicBaseUrl` = `import.meta.env.BASE_URL`, hudba je v `public/audio/`).

- Dvě sběrnice: hudba a efekty, každá s vlastním přepínačem. `setMuted(reason, true)` ztlumí obě, dokud nějaký důvod trvá: `ad` (reklama), `hidden` (skrytá karta), `portal` (`watchPortalMute`).
- Efekty (`Effect`) jsou syntetické přes Web Audio, bez souborů. Hudba (`MusicTrack`) ze souboru ve smyčce; soubor se stahuje až při prvním `playMusic` dané stopy.
- `AudioContext` vznikne nebo se obnoví v `unlock()` z prvního vstupu hráče (iOS). Efekty před odemčením se zahodí, požadovaná hudba začne hrát po odemčení.
- `sounds.html` + `src/dev/sounds.ts`: vývojová zvukovka, jen v dev serveru (Vite buildí jen `index.html`; WP6 `release:check` hlídá, že v buildu není).

## Vibrace

Typy: `src/haptics/contract.ts`. Implementace: WP3. Volá: shell (přepínač), herní služba `haptics`.

`src/haptics/index.ts` exportuje `createHaptics(): Haptics`. `supported` = existuje `navigator.vibrate` a zároveň jde o dotykové zařízení (`navigator.maxTouchPoints > 0`), jako v Parcel Pull: počítačové prohlížeče funkci mají, ale nevibrují. Shell ukáže přepínač vibrací jen tehdy. `pulse` nic nedělá, když vibrace nejsou nebo jsou vypnuté.

## Herní vrstva

Typy: `src/game/contract.ts`, chování a scénáře `docs/specs/game-contract/spec.md`. Implementuje: hra (ukázková hra `src/demo/`). Volá: `src/main.ts` a shell.

`GameDefinition.createTitleScene?` (volitelné): hra vykreslí animovanou scénu úvodní obrazovky, šablona ji pozastavuje, když titul není vidět.

`src/game/index.ts` exportuje `game: GameDefinition<GameData>`. Jiná hra = jiný export v tomto souboru, nic dalšího se nemění.

- Shell vytvoří prázdný `host` element v rámu, který už má rozměr, a zavolá `game.create(host, services)`. Do `host` šablona nic nevkládá a nečte ho; hra v něm může mít DOM, `<canvas>` 2D nebo WebGL.
- Hned po `create` shell zavolá `resize` s rozměrem hostu v CSS px a `devicePixelRatio`, pak při každé změně (ResizeObserver). Hra vykresluje ostře v `width * pixelRatio`.
- `startLevel(level)` se vyřídí, až je úroveň hratelná (smí nahrát assety). `restart` vrátí aktuální úroveň do začátku.
- `pause` zastaví čas, animace i vstup (pauza, okno, reklama, skrytá karta); `resume` je obnoví. Opakované volání nic nemění.
- Hra hlásí `services.gameplayStart()`, když úroveň čeká na hráče, a `gameplayStop()`, když skončila. Shell to spojí s vlastním stavem (viz Platforma).
- Dobu úrovně měří shell, ne hra: sčítá čas, kdy je gameplay spuštěný podle `gameplayStart`/`gameplayStop`, a nepočítá pauzu, okna, reklamu ani skrytou kartu.
- `services.tutorial.offerSkip(onSkip)`: hra nabídne přeskočení návodu; shell ukáže ikonové tlačítko a po stisku zavolá `onSkip`. Vrací funkci, která tlačítko stáhne; shell ho stáhne i při opuštění úrovně. Přeskočení si pamatuje hra ve svých datech.
- `services.requestPause()`: hra požádá shell o pauzu (např. ztratila pointer lock). Shell otevře pauzu a zavolá `pause`; když už je hra v pauze nebo neběží úroveň, nic se nestane.
- Když `game.create` vyhodí nebo `startLevel` skončí odmítnutím, shell ukáže chybové okno s tlačítkem „Zkusit znovu“, které zopakuje neúspěšný krok (`create`, nebo `startLevel` téže úrovně).
- Hra hlásí konec pokusu jednou přes `reportOutcome`: `won` (hvězdy 1–3 a skóre) nebo `lost`. Shell uloží výsledek (`recordWin`), ukáže okno výsledku a pošle události portálu. Další `startLevel` nebo `restart` začne nový pokus.
- `services.storage` čte a zapisuje herní část profilu (`Profile.game`), kterou načte `GameDefinition.storage.parse`.
- `services.text` překládá vždy do aktuálního jazyka; po změně jazyka shell zavolá `languageChanged`, pokud ho hra má.
- `destroy` uvolní všechno, co hra vytvořila, včetně prvků v `host`.
- `playSolution` (volitelné, pro videa WP6): po `startLevel` přehraje řešení úrovně sama, sledovatelným tempem, a vyřídí se po výhře. Řešení bere z dat úrovně (viz Nástroje úrovní), řešič za běhu nespouští.

## Nástroje úrovní

Typy: `tools/levels/contract.ts`. Implementace: WP5. Volá: skripty `levels:*`, testy úrovní a hra (svou implementací `LevelGame`).

Všechno je čisté: bez DOM, bez hodin a bez `Math.random()`; náhoda přichází jako `Random` ze seedu.

- Hra implementuje `LevelGame<Level, State, Move>`: `puzzle(level)` (`Puzzle<State, Move>` pro řešič), `elements(level)` (mechaniky úrovně), `fingerprint(level)` (shodný pro tutéž hádanku po zrcadlení, otočení, přebarvení), `candidate(random, elements)` a volitelně `difficulty(metrics)`.
- Obecné nástroje v `tools/levels/` (WP5): řešič `solve(puzzle, options): SolveResult<Move>` projde celý dosažitelný graf až do `maxStates` a změří `DifficultyMetrics`; generátor (kandidáti → řešení → metriky → odstranění duplicit podle otisku) vrací `LevelDescription<Level>`; řazení podle obtížnosti s plynulou křivkou a s `ElementPlan` vrací `CampaignLevel<Level>[]`; ověření dodaných úrovní (`levels:verify`) je test v `tools/levels/**/*.test.ts`, takže ho spouští i `npm test`; kampaň znovu negeneruje. Shodu souboru s výstupem `levels:generate` ověřuje samostatný skript `levels:check` mimo `npm test`.
- Úroveň nad limitem stavů (`kind: 'limit'`) se vyřadí, nikdy se nehádá.
- Řešení počítají jen nástroje `levels:*` a ukládají je do dat úrovní. Hra za běhu z `tools/` nic neimportuje (kromě typů), řešič ani generátor nespouští.

Dodané úrovně: `src/<hra>/levels/levels.json` (ukázková hra `src/demo/levels/levels.json`), pole `DeliveredLevel<Level, Move>` v pořadí kampaně. Zapisují ho nástroje `levels:*`, hra ho importuje jako JSON. Položka: `number` (od 1), `level`, `solution` (nejkratší řešení, které přehrává `playSolution`), `elements`, `introduces` (jen u první úrovně s daným prvkem), `fingerprint`, `metrics`. `Level` i `Move` musí projít `JSON.stringify` beze změny.

`levels:verify` pro každý soubor dodaných úrovní ověří:

- počet položek je `game.levelCount` a `number` jde od 1 po jedné,
- `solution` aplikované od `puzzle(level).start` přes `apply` vede jen po tazích z `moves` a končí ve stavu `isSolved`,
- řešič úroveň znovu vyřeší v limitu stavů (`kind: 'solved'`) a naměří stejné `metrics`; `solution.length` je `metrics.solutionLength`,
- `elements` a `fingerprint` odpovídají `elements(level)` a `fingerprint(level)`, otisky jsou v souboru jedinečné,
- `introduces` je právě u první úrovně, která daný prvek používá.

## Start aplikace

`src/main.ts` (kostra WP1, zapojení WP4) v pořadí: `createPlatform` → `loadingStart` → `createSave` (s `platform.store`) → `chooseLanguage` a `createI18n` → `createAudio` a `createHaptics` (přepínače z profilu, `watchPortalMute` → `setMuted('portal', …)`) → shell → `game.create`. Kostra z WP1 zatím jen vykreslí rám a spustí hru s nečinnými službami a herními daty v paměti; v dev buildu nastaví `window.__gameTestControl` nad zástupnou hrou.

## Testovací háčky

Jen v dev buildu (`import.meta.env.DEV`), produkční build je nesmí obsahovat a `release:check` (WP6) to ověří:

Test je nastavuje přes `page.addInitScript` před načtením stránky, kromě `__gameTestControl`, který nastavuje aplikace sama.

- `window.__gameTestPlatform?: Platform` (`src/platform/contract.ts`) – řízená platforma pro e2e (reklamy, ztlumení, události). Čte `createPlatform` (WP2).
- `window.__gameTestToday?: LocalDate` (`src/save/contract.ts`) – dnešní místní datum pro denní odměnu a `firstVisit`. Čte `src/main.ts` při určení `today` (WP4).
- `window.__gameTestControl?: GameTestControl` (`src/game/contract.ts`) – řízení hry pro natáčení videí a snímků. Nastavuje `src/main.ts`: kostra WP1 nad zástupnou hrou, plné zapojení shell/main (WP4). Používají ho nástroje `media:*` (WP6), které běží nad dev serverem (`npm run dev`), protože produkční build háček nemá. `openLevel(level)` otevře úroveň rovnou, bez titulní obrazovky, denní odměny a okna prvního spuštění, a vyřídí se, až je hratelná; úroveň mimo 1–`game.levelCount` odmítne `RangeError`. `playSolution()` spustí `GameInstance.playSolution` a vyřídí se s koncem přehrávání; odmítne, když hra `playSolution` nemá nebo není otevřená úroveň.
- `window.__gameTestLevelCount?: number` (`src/game/contract.ts`) – počet úrovní, který ukáže výběr úrovní místo `game.levelCount`, pro ověření se 120 úrovněmi. Čte shell (WP4).

Další háček přidá balíček, který ho potřebuje, do této sekce přes manažera.
