# Shell

Rám, pozadí, obrazovky a okna šablony kolem hry a jejich napojení na platformu, úložiště, zvuk, vibrace a texty. Volání služeb a hry: `docs/plan/API.md` (sekce „Platforma“, „Herní vrstva“, „Start aplikace“, „Testovací háčky“). Vzhled: `docs/design/README.md`.

Implementace: `src/main.ts` (start a tok obrazovek), `src/shell/gameplay.ts` (zastavení hry, gameplay pro portál a doba úrovně), `src/shell/backdrop.ts`, `levelSelect.ts`, `title.ts`, `dialog.ts` (okna), `settings.ts`, `result.ts`, `daily.ts`, `inputMode.ts`, `icons.ts`; styly `src/styles/`.

Testy: unit `src/shell/gameplay.test.ts`; e2e `e2e/frame.spec.ts`, `e2e/level-select.spec.ts`, `e2e/screens.spec.ts`, `e2e/portal.spec.ts`. Obrazovky a portálová pravidla se ověřují nad testovací hrou `e2e/support/testGame.ts`, která umí jen kontrakt (e2e ji podstrčí místo `src/game/index.ts`), a nad zaznamenávající platformou přes `__gameTestPlatform` (`e2e/support/shell.ts`). Úroveň se v e2e vyhrává jen přes kontrakt nebo `__gameTestControl.playSolution()`.

## Požadavky

### R1 Rám a pozadí

Pozadí vyplní celé okno: obrázek na šířku nebo na výšku podle orientace okna, `object-fit: cover`, bez rozmazaných pruhů. Herní host vyplní rám (celé okno) a hra dostane `resize` s rozměrem hostu (`getBoundingClientRect`, pak `contentRect` z `ResizeObserver`) a `devicePixelRatio` hned po `create`, při každé změně rozměru a při změně pixel ratio (přesun okna na jinou obrazovku, zoom; dotaz `resolution` v `matchMedia`).

- **Scénář:** Na 1920 × 1080, 1366 × 768, 844 × 390 a 390 × 844, s pixel ratio 1 i 2, pokrývá obrázek správné orientace celé okno, host hry má rozměr okna a poslední `resize` hry odpovídá rozměru hostu a pixel ratio; nový rozměr okna i nové pixel ratio přijdou jako `resize`. `e2e/frame.spec.ts`.

### R2 Start a první spuštění

Pořadí: `createPlatform` → `loadingStart` → profil → jazyk → zvuk a vibrace (přepínače z profilu, `watchPortalMute` → ztlumení `portal`) → obrazovky → `game.create`. `loadingStop` přijde, jakmile je první obrazovka použitelná (nebo se ukáže chybové okno), a vždy před prvním `gameplayStart`. Při úplně prvním spuštění (`fresh`) jde hráč rovnou do úrovně 1, bez titulní obrazovky, výběru úrovní a denní odměny (portály: CrazyGames Full Launch nejvýš 1 klik, Poki rovnou úroveň 1); titulní obrazovka přijde až při dalších návštěvách. Když úložiště nejde číst ani zapisovat (Safari v soukromém režimu, zakázané cookies), hra jede s profilem v paměti, každé spuštění je pak „první“, titul hlásí, že postup se neuloží, a příčina se jednou zapíše do konzole (`console.warn`).

- **Scénář:** `loading stops before gameplay starts and a first launch goes straight into level 1`. `e2e/portal.spec.ts`. `with blocked storage the game starts in level 1, warns once and the title tells progress may be lost` (`e2e/portal-rules.spec.ts`).

### R3 Titulní obrazovka

Vracející se hráč začne na titulní obrazovce: scéna hry (nebo pozadí), název hry, malá kapsle s mincemi, velké dominantní „Play“ (ikona + text, řádově větší než ostatní prvky) a ikonová tlačítka pro výběr úrovní a nastavení (název čtečce přes `aria-label`); žádné statistiky. Hra smí dodat animovanou scénu háčkem `GameDefinition.createTitleScene` (viz `docs/specs/game-contract/spec.md`): šablona ji vytvoří při prvním zobrazení titulu, `resume` volá při každém zobrazení titulu a `pause` při každém skrytí. Textová tlačítka v oknech (pauza, výsledek, denní odměna, chyba startu) mají před textem ikonu. „Play“ otevře nejnižší odemčenou úroveň bez výhry. Když se postup neukládá (`persistent: false`), obrazovka to řekne.

- **Scénář:** `Play on the title screen opens the first level without a win`; `the game's title scene runs only while the title screen is visible, and Play stays the largest control`. `e2e/screens.spec.ts`.

### R4 Výběr úrovní

Světy po `gameConfig.levelsPerWorld` úrovních, jeden svět na stránku, šipky a PageUp/PageDown. Otevře se na světě další úrovně. Dlaždice: zamčená (zámek, `aria-disabled`, nic nedělá), další na řadě (akcent), otevřená, dokončená s 0–3 hvězdami. Součet hvězd počítá jen úrovně do `levelCount` (profil smí mít výsledky úrovní 1–100). Ovládání myší, dotykem a klávesnicí (šipky posouvají fokus). Zpět i Esc vedou na titulní obrazovku. V dev buildu ukáže `__gameTestLevelCount` úrovní.

- **Scénář:** Se 120 úrovněmi a 46 vyhranými se otevře svět 3 se správnými stavy a součtem hvězd; stránkování se zastaví na obou koncích; zamčená úroveň nic nespustí; klávesnice prochází dlaždice i světy; Zpět a Esc vedou na titul; hvězdy uložené úrovně za `levelCount` se do součtu nepočítají. `e2e/level-select.spec.ts`.

### R5 Nastavení

Hudba, zvukové efekty, vibrace (jen když `haptics.supported`) a jazyk (en/cs). Každá změna platí hned a uloží se do profilu; změna jazyka přepíše všechny texty, `lang` dokumentu a zavolá `languageChanged` hry. Z pauzy otevřené nastavení se po zavření vrací do pauzy.

- **Scénář:** `settings switch the sound and vibration and change the language at once`, `the settings offer the vibration switch`. `e2e/screens.spec.ts`.

### R6 Pauza

Pauzu otevře tlačítko nad hrou, klávesy P, mezerník a Esc (Esc nestačí samotný: na CrazyGames ukončuje celou obrazovku, Poki chce Esc nebo mezerník), skrytá karta a `requestPause` hry, jen když běží neukončená úroveň a není otevřené jiné okno ani reklama. Pauza hru zastaví (`pause`) a zastaví gameplay u portálu. Nabízí pokračovat (i P, Esc a křížek; mezerník stiskne tlačítko, které má fokus, a jinak pauzu neotevírá ani nezavírá; držená klávesa se neopakuje; kombinace s Ctrl/Cmd/Alt a P psané do textového pole pauzu neovládají), začít znovu, nastavení a výběr úrovní. Opuštění neukončené úrovně se hlásí jako `level_exit`.

- **Scénář:** `gameplay stops for the pause, the game asking for it, a hidden tab and the menus` (`e2e/portal.spec.ts`), `the pause restarts the level, opens the settings and leads to the level select` (`e2e/screens.spec.ts`), `pause keys` (`e2e/portal-rules.spec.ts`).

### R7 Gameplay u portálu a doba úrovně

Gameplay u portálu běží, jen když hra hlásí `gameplayStart` a hru nic nedrží: načítání, obrazovka nabídky nebo načítaná úroveň, okno, reklama, skrytá karta. Hra je zastavená (`pause`), kdykoli ji něco drží, a běží (`resume`), jen když nic. Doba úrovně (`level_win.durationMs`) je součet času, kdy gameplay u portálu běžel, od začátku pokusu. Karta skrytá už při startu (nebo během načítání SDK) drží hru i zvuk od začátku; po zobrazení hra běží bez okna pauzy, protože ji hráč ještě neviděl.

- **Scénář:** Unit testy `src/shell/gameplay.test.ts`; `the level duration leaves out the pause`, `a tab hidden from the start holds gameplay and the sound until it is shown` (`e2e/portal.spec.ts`).

### R8 Výsledek úrovně

Na `reportOutcome` shell uloží výhru (`recordWin`), připíše mince (5 za každou hvězdu nad dosavadní maximum úrovně), pošle `level_win` s hvězdami a dobou nebo `level_fail`, po první výhře úrovně `reportProgress` (podíl vyhraných úrovní do `levelCount`) a po 600 ms ukáže okno: výhra s hvězdami, skóre, nejlepším skóre a získanými mincemi, „Next level“ (není-li úroveň poslední), „Play again“ a „Levels“; prohra s „Try again“ a „Levels“. Znovu = `restart` a `level_restart`.

- **Scénář:** `a win shows stars, score and best score and saves progress and coins`, `a loss offers Try again, and the last level offers no next one` (`e2e/screens.spec.ts`), `progress goes to the portal store and completion is reported after the first win`, `completion counts only the game's own levels` (`e2e/portal.spec.ts`).

### R9 Reklamy

Interstitial jen při přechodu na další úroveň z okna výsledku (nikdy po prohře), jen když `supportsAd('interstitial')` a pravidla v `gameConfig.interstitial` (`src/config.ts`) ho dovolí. Výchozí: ne po vyhrané úrovni 1–5 (`afterLevel: 5`); hra číslo přepíše v configu. Shell nemá žádný vlastní časovač ani počítadlo četnosti: jak často se reklama zobrazí, řídí portál (CrazyGames nejvýš 1 midgame za 3 minuty, Poki `commercialBreak` sám). Logika je funkce `allowsInterstitial` v `src/shell/interstitial.ts`. Rewarded jen na kliknutí hráče (zdvojení denní odměny) a jen když `supportsAd('rewarded')`; tlačítko odměny (`rewardedActionButton`) má ikonu 🎬 (klapka), nikdy není zelené (Poki to zakazuje) a vedle něj je vždy obyčejné tlačítko „Claim“ stejně velké. Po `adError`/zrušení se neodměňuje. Od žádosti do vyřízení: hra zastavená, gameplay u portálu zastavený, zvuk ztlumený (`ad`), vstup zamčený (`#app` je `inert`, Esc nic neotevře). Žádost i výsledek se hlásí (`ad_request`, `ad_outcome`).

- **Scénář:** `CrazyGames Basic Launch never asks for an ad`, `with the default rules no ad follows the first levels`, `a lost level is never followed by an ad`, `Full Launch and Poki show an interstitial between levels with the sound muted and input locked` (`e2e/portal.spec.ts`; testy reklamy přepisují pravidla přes dev-only `window.__gameTestInterstitial`). Hranice 5. a 6. úrovně, žádný časovač a vlastní pravidlo hry: `src/shell/interstitial.test.ts`.

### R15 Přeskočitelný návod, bez vlastní celé obrazovky, 16:9

Portály chtějí návod přímo ve hře a přeskočitelný. Hra zavolá `services.tutorial.offerSkip(onSkip)`; shell nad úrovní ukáže ikonové tlačítko „Skip tutorial“ (vpravo nahoře) a po stisknutí zavolá `onSkip` a tlačítko schová. Tlačítko zmizí i při opuštění úrovně, jejím konci a restartu. Že hráč návod přeskočil, si hra pamatuje ve vlastních datech (`storage`). Shell nemá tlačítko celé obrazovky a nikdy nevolá Fullscreen API: dává ho portál (`release:check` takový build odmítne). Shell se vejde bez rolování a bez ovládacích prvků mimo okno na velikostech Poki 640×360, 836×470 a 1031×580.

- **Scénář:** `the game can offer a tutorial skip …`, `a tutorial skip does not stay on the screen after the level is left`, `the shell has no full screen button and never asks for full screen`, `at the Poki size … the screens and windows fit without scrolling` (`e2e/portal-rules.spec.ts`).

### R10 Denní odměna

Okno se ukáže při startu vracejícího se hráče v pozdější den, než je `firstVisit`, když dnešní odměna není vybraná; nikdy při prvním spuštění. Ukazuje 7denní řadu mincí (`dailyRewardCoins`) s dnešním dnem. „Claim“ připíše mince; „Double it with an ad“ (jen s rewarded reklamou) je zdvojí, jen když reklama doběhne (`completed`), jinak okno oznámí, že reklama není, a nechá obyčejné vyzvednutí. Zavření okna (křížek, Esc, klik mimo okno) odměnu rovnou připíše stejně jako „Claim“ (jednoduchou, bez zdvojení); denní odměna tak nepropadne. Klik mimo okno zavře každé zavíratelné okno shellu.

- **Scénář:** `a later day than the first visit shows the window and the claim adds the coins`, `the next day continues the row and a claimed day shows no window`, `the day of the first visit shows no window`, `closing the window with the close button / Esc / a click outside the window claims the reward`, `a rewarded ad doubles the coins only when it completes`. `e2e/screens.spec.ts`.

### R11 Zvuk

`audio.unlock()` při každém gestu hráče (pointerdown, pointerup, click, keydown, touchend), protože iOS zvuk po přerušení znovu zastaví. Ztlumení při skryté kartě (`hidden`), reklamě (`ad`) a portálovém ztlumení (`portal`). Hudba `menu` na titulu a výběru úrovní, `gameplay` v úrovni. Tlačítka shellu hrají `tap`, přepínače `toggle`, vyzvednutí odměny `coin`.

- **Scénář:** `the portal mute and a hidden tab silence the game`, `a game started while the portal mutes stays silent after the first gesture`, ztlumení během reklamy v testu interstitialu. `e2e/portal.spec.ts`.

### R12 Chyba startu

Když `game.create` vyhodí nebo `startLevel` odmítne, shell ukáže okno „The game could not start“ s „Try again“, které zopakuje neúspěšný krok (`create` s novým prázdným hostem, nebo `startLevel` téže úrovně). Chyba zůstane vidět vývojářům jako nezachycená chyba (`reportError`).

- **Scénář:** `a game that fails to start shows the error window, and Try again repeats the failed step`. `e2e/screens.spec.ts`.

### R13 Vývojové řízení

V dev buildu `window.__gameTestControl.openLevel(level)` otevře úroveň rovnou (zavře titul, denní odměnu i jiné okno) a vyřídí se, až je hratelná; úroveň mimo 1–`game.levelCount` odmítne `RangeError`. `playSolution()` přehraje řešení otevřené úrovně (i po „Play again“ z okna výsledku); mimo úroveň (titul, výběr úrovní, načítaná úroveň) odmítne chybou.

- **Scénář:** `the development control opens a level past the title and the daily reward and plays its solution` (`e2e/screens.spec.ts`), `the development control opens a level and plays its solution to the end` (`e2e/smoke.spec.ts`).

### R14 Jazyk a přístupnost

Jazyk: uložená volba, jinak jazyk prohlížeče, jinak angličtina. Všechny texty z `src/i18n`. Při `prefers-reduced-motion` žádné animace oken, stránek ani hvězd. Okna jsou modální (`role="dialog"`, pozadí `inert`), fokus se vrací na prvek, odkud okno otevřel; fokus na hlavní akci se přesune jen hráči s klávesnicí.

- **Scénář:** `follows the browser`, `falls back to English`, `windows appear without animation`. `e2e/screens.spec.ts`. Všechny e2e testy shellu hlídají, že konzole je bez chyb.
