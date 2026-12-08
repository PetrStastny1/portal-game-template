# Platforma

Adaptéry portálů za jedním rozhraním `Platform`. Typy: `src/platform/contract.ts`, popis volání: `docs/plan/API.md`, sekce „Platforma“. Implementace: `src/platform/` (`index.ts` výběr, `startup.ts` načtení SDK, `portal.ts` společná část portálů, `crazygames.ts`, `poki.ts`, `local.ts`). Volání SDK portálů jsou jen v `src/platform/`.

## Požadavky

### R1 Výběr adaptéru podle buildu

`createPlatform()` vrátí lokální adaptér, když `VITE_PLATFORM` není `crazygames` ani `poki`, a nenačte žádné SDK. CrazyGames build je Full Launch jen s `VITE_CRAZYGAMES_LAUNCH=full`; bez hodnoty nebo s `basic` je Basic Launch (bez reklam).

- **Scénář:** Lokální build `src/platform/index.ts` neobsahuje adresy SDK ani `connectPortal`. Ověřeno buildem vstupu `src/platform/index.ts` bez `VITE_PLATFORM` a hledáním `crazygames-sdk`/`poki-sdk` ve výstupu (WP2, ruční kontrola; e2e WP4).

### R2 Lokální adaptér

`id: 'local'`, `supportsAd` false pro oba druhy, `requestAd` vrátí `unavailable`, `watchPortalMute` zavolá posluchače jednou s `false`, `store` chybí, ostatní volání nic nedělají.

- **Scénář:** Test `the local platform offers no ads, no portal mute and no portal store` (`startup.test.ts`).

### R3 Načtení SDK s rozpočtem

Portálový build vloží jediný oficiální skript (`https://sdk.crazygames.com/crazygames-sdk-v3.js`, `https://game-cdn.poki.com/scripts/v2/poki-sdk.js`) a na skript i `init()` čeká dohromady nejvýš `sdkStartupBudgetMs` (1 800 ms). Lokální adaptér se použije a skript se odstraní, když skript nejde načíst, SDK po načtení chybí, `init()` odmítne, CrazyGames po `init()` hlásí jiné prostředí než `crazygames` nebo `local`, nebo rozpočet vyprší. Start dokončený po rozpočtu už žádné volání SDK nespustí (ani `init()` u skriptu načteného pozdě, ani zjištění `SDK.data`).

- **Scénář:** CrazyGames i Poki vloží právě jeden skript s oficiální adresou a po `init()` vrátí svůj adaptér.
- **Scénář:** Chyba načtení skriptu, skript bez SDK, odmítnuté `init()`, prostředí `disabled` → lokální adaptér, skript odstraněný; u `disabled` žádné další volání SDK po `init()`.
- **Scénář:** Rozpočet vyprší při čekání na `init()` i na skript → lokální adaptér; pozdní `init()` ani pozdní načtení skriptu SDK nevolá.
- Ověřuje `startup.test.ts` proti náhradnímu `document` a SDK.

### R4 Loading a gameplay

`loadingStart`/`loadingStop` jdou do SDK (CrazyGames `game.loadingStart/Stop`, Poki jen `gameLoadingFinished` při `loadingStop`, opakované `loadingStop` se neposílá). `gameplayStart`/`gameplayStop` před `loadingStop` adaptér podrží a pošle po něm. Opakované volání bez opačného se slučuje, SDK nikdy nedostane dva starty po sobě ani stop bez startu. Během otevřené žádosti o reklamu je gameplay u portálu zastavený; po vyřízení adaptér pošle stav, o který hra požádala naposledy.

- **Scénář:** Testy `loading and gameplay signals …` (`crazygames.test.ts`), `loading end and merged gameplay signals …` (`poki.test.ts`).
- **Scénář:** Test `gameplay stays stopped while an ad is open and the last requested state follows it` (`crazygames.test.ts`), `a second request while a break is open …` (`poki.test.ts`).

### R5 Reklamy

`supportsAd` je známé předem: CrazyGames Basic Launch a lokální adaptér `false`, CrazyGames Full Launch a Poki `true`. Když je `false`, `requestAd` vrátí hned `unavailable` a SDK nevolá. Druhá žádost, dokud je první otevřená, vrátí `unavailable` bez volání SDK. Každá žádost se vyřídí právě jednou; pozdní signály SDK se zahodí a SDK, které neodpoví do `adTimeLimitMs` (90 s), ukončí žádost výsledkem `error`.

- CrazyGames: interstitial = `ad.requestAd('midgame')`, rewarded = `ad.requestAd('rewarded')`; `adFinished` → `completed`; `adError` s kódem `adsDisabled`, `unfilled`, `adblock`, `adCooldown` → `unavailable`, jiný kód nebo výjimka (synchronní i odmítnutý Promise) → `error`. `adError` se předává vždy, jinak by SDK u nezobrazené rewarded reklamy volalo `adFinished`.
- Poki: interstitial = `commercialBreak` → `completed`, když reklama začala (`onStart`), jinak `unavailable`; rewarded = `rewardedBreak` → `true` je `completed`, `false` po začátku `cancelled`, bez začátku `unavailable`; odmítnutý Promise → `error`.
- **Scénář:** Testy `Basic Launch offers no ads …`, `Full Launch maps …`, `ad errors map …`, `a second request …`, `an SDK that never answers …` (`crazygames.test.ts`); `interstitial is a commercial break …`, `rewarded is a rewarded break …` (`poki.test.ts`).

### R6 Ztlumení portálem

CrazyGames: `watchPortalMute` zavolá posluchače hned s `game.settings.muteAudio` a pak při každé změně `muteAudio` (`addSettingsChangeListener`; změna jiného nastavení posluchače nevolá). Vrácená funkce posluchače odhlásí. Poki a lokální adaptér zavolají posluchače jednou s `false`.

- **Scénář:** Test `portal mute is reported at once and on every change of muteAudio, until unsubscribed` (`crazygames.test.ts`).

### R7 Události a postup

Poki mapuje události úrovní na `measure('level', '<číslo>', start|restart|complete|fail|exit)`, pokud SDK `measure` má; události reklam zahodí. CrazyGames události ignoruje a `reportProgress` posílá jako `game.reportGameCompletedPercentage(Math.floor(p))`, pokud SDK funkci má. Poki a lokální adaptér postup ignorují.

- **Scénář:** Testy `level events become measure calls …` (`poki.test.ts`), `progress is reported in whole percentages …` (`crazygames.test.ts`).

### R10 Jazyk z portálu

`Platform.language` je jazyk hráče, jak ho hlásí portál: CrazyGames `SDK.user.systemInfo.locale` (např. `en-US`; dokumentace sdk/user ji jmenuje pro volbu jazyka hry), Poki `PokiSDK.getLanguage()` (synchronní, malé základní písmeno jazyka, `en`; dokumentace guide/localization). Lokální adaptér ho nemá. Pořadí volby jazyka: uložená volba hráče, jazyk portálu, jazyky prohlížeče, `gameConfig.languages[0]` (angličtina).

- **Scénář:** `the player's language is the locale from the SDK system info` (`crazygames.test.ts`), `the player's language is the one the SDK reports` (`poki.test.ts`), `language from the portal` (`e2e/portal-rules.spec.ts`).

### R8 Progress Save

CrazyGames `store` je `SDK.data`, když zkušební čtení projde; když vyhodí (`dataModuleDisabled` nebo jiná chyba), `store` chybí a profil zůstane v `localStorage`. Poki a lokální adaptér `store` nemají.

- **Scénář:** Test `Progress Save is the store when the data module works and absent when it is disabled or fails` (`crazygames.test.ts`).

### R9 Vývojový háček

V dev buildu vrátí `createPlatform()` `window.__gameTestPlatform`, pokud ho test nastavil. Produkční build větev ani název neobsahuje.

- **Scénář:** `npm run build` a hledání `__gameTestPlatform` v `dist` nic nenajde; build vstupu `src/platform/index.ts` v režimu development název obsahuje, produkční ne (WP2, ruční kontrola). Kontrolu balíčku přidá `release:check` (WP6), použití v e2e WP4.
