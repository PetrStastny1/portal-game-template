# Answers to the portal QA questions

Copy this file for the game, replace every `<...>` and delete what the portal does not ask. Answers describe the build in the uploaded package; check each one against the game before sending.

## Technical

- **SDK:** the build loads one official script (CrazyGames SDK v3 or the Poki SDK) and waits for `init()`. If the script is blocked, missing, rejected or takes longer than 1.8 s, the game runs without it and saves to the browser.
- **Ads:** CrazyGames Basic Launch asks for none. Full Launch and Poki show an interstitial between levels (never after a loss or in the first 5 levels; how often an ad appears is up to the portal, the game has no ad timer) (the sound is muted and input is locked while it plays) and `<rewarded ad: where, or "none">`.
- **Loading and gameplay events:** `loadingStart`/`loadingStop` around the load; `gameplayStart`/`gameplayStop` only while a level waits for the player, not during pause, windows, ads or a hidden tab.
- **Sound:** muted during ads, in a hidden tab and when the portal asks for it; music and effects can be switched in the settings. The sound starts after the first tap or key press (browser rule).
- **Saving:** CrazyGames Progress Save (`SDK.data`) when the form option is chosen, otherwise the browser's `localStorage`; Poki uses `localStorage`.
- **Size and files:** `<MB>` MB in `<number>` files (`npm run release:check`); relative paths only; no external requests except the SDK script.
- **Languages:** English and `<other languages>`; the browser language decides, English otherwise, the player's choice has priority.
- **Devices:** desktop and mobile, portrait and landscape; mouse, touch `<and keyboard>`.
- **Data collected:** none beyond what the portal SDK collects; no accounts, no analytics of our own.

## Content

- **Age rating / sensitive content:** `<none>`
- **Violence, gambling, user-generated content, chat:** `<none>`
- **Third-party assets and licences:** `<fonts, music, images and their licences>`
- **Unique selling point:** `<one sentence>`
