# Release checklist

Steps for releasing a game built on the template to CrazyGames (Basic Launch first, then Full Launch) and Poki. Uploading is done by hand by the owner; nothing here uploads anything. Limits and rules come from the portals' documentation: [CrazyGames technical requirements](https://docs.crazygames.com/requirements/technical/), [game covers](https://docs.crazygames.com/requirements/game-covers/), [Progress Save](https://docs.crazygames.com/requirements/account-integration#progress-save), [Poki SDK](https://developers.poki.com/guide/sdk-html5).

Portals take a FOLDER with `index.html` in its root. CrazyGames does not accept a ZIP. `npm run release:package` produces that folder.

## 0. Look before the style is locked

- [ ] Before a game's visual style is locked, compare it with 10 recently approved games of the same category on CrazyGames (screens, covers, first levels). Write the links and the conclusions (what the game takes over, what it deliberately does differently) in `docs/design/COMPARISON.md` (copy `docs/design/COMPARISON.template.md`). Without this file the style is not locked.
- [ ] Appearance rules (from the comparison of recently approved puzzle games; Parcel Pull was rejected for overall quality):
  - Light, varied palette; the background calmer than the game pieces.
  - A full board with plenty of pieces to clear.
  - Tutorial without text (a hand or a mascot) in the first levels.
  - The level goal and progress are always visible.
  - Icon buttons instead of text buttons.
  - Title screen with a scene and a big Play, not statistics (the template shows only the name, Play and Levels; the game supplies the scene through its backdrop).
  - Cover with a striking character or object and a big title.

## 1. Before the build

- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e` pass.
- [ ] `src/config.ts` has the game's own `id`, `name`, `pagesBase`. The `id` never changes after release (saved progress).
- [ ] The game has English and picks the language by the browser, English otherwise (CrazyGames requirement; the template does it).
- [ ] Everything is committed: a package built from a dirty tree gets `-dirty` in its name.

## 2. Build and package

- [ ] CrazyGames Basic Launch (no ads): `npm run release:package -- crazygames`
- [ ] CrazyGames Full Launch (interstitial and rewarded ads): `npm run release:package -- crazygames-full`
- [ ] Poki: `npm run release:package -- poki`
- [ ] Each command ends with `OK` from `release:check`. The package is `release/<game id>-<target>-<date>-<commit>/`. Upload the contents of this folder.
- [ ] Limits checked by `release:check`: at most 1 500 files, at most 50 MB at the start (the mobile main page should stay under 20 MB; the check only warns), relative paths only, no source maps, no development hooks, no `sounds.html`.
- [ ] The first CrazyGames upload is Basic Launch (`build:crazygames`); after the move to Full Launch upload `build:crazygames:full`.

## 3. Manual check in the portal's own test environment

- [ ] CrazyGames: open the package in the CrazyGames Preview (private). The game starts, Basic Launch asks for no ad, a level can be won and the next one opens, the portal mute silences the game.
- [ ] Interstitial rule (`interstitial.afterLevel` in `src/config.ts`) is the template default or the game's deliberate change: never after a loss, none in the first 5 levels. The template has no ad timer; the portal decides how often (CrazyGames at most one midgame per 3 minutes).
- [ ] CrazyGames Full Launch: interstitial between levels and the rewarded ad (hint or reward) finish and give control back.
- [ ] Poki: open the package in the [Poki Inspector](https://inspector.poki.dev/). Loading, the event sequence on a move, pause and ad, a finished and a cancelled rewarded ad.
- [ ] The game also runs with the SDK script blocked (local mode) and offline after loading.
- [ ] Phone and desktop, portrait and landscape; mouse, touch and keyboard work.

## 4. Images and videos (made by hand or by the game's own tools)

- [ ] Two cover sets from one artwork without text (a striking character or object, not a screenshot): `npm run media:covers -- --art <file>` writes `release/media/crazygames/` (1920 x 1080, 800 x 1200, 800 x 800, only the game title) and `release/media/poki/` (square 1024 x 1024, NO text; Poki's site background is #83FFE7, avoid a similar colour). Look at them once.
- [ ] CrazyGames cover rules: only the game title as text; NOTHING in the top left corner (the portal puts the "New" label there); no frame or border, no icons, store badges or other logos, nothing blurry or pixelated.
- [ ] Preview videos (run `media:covers` first): `PORT=<port> npm run media:video -- --level <n>` writes `release/media/<id>-preview-1920x1080.mp4` and `-1080x1620.mp4` (15-20 s, H.264, no sound, max 50 MB). The video starts with the static cover (1 s), then the playable level, with no mouse cursor. Pick a level that looks good from its first second. No "Play now" text, no speed-up.
- [ ] Screenshots: `PORT=<port> npm run media:screens -- --level <n>` writes the title, the level select and the level at both sizes.
- [ ] Watch each video and screenshot once before uploading. Videos are recorded locally only (CI does not record).

## 5. Form

- [ ] Fill in `docs/release/crazygames-form.md` (copy it for the game): title, descriptions, controls, category, tags.
- [ ] Choose **Progress Save** in the CrazyGames form. Without it the SDK reports `dataModuleDisabled` and progress stays in the browser only.
- [ ] Orientation (portrait and landscape) and platforms (desktop, mobile) match what the game supports.
- [ ] Answer the portal's QA questions from `docs/release/qa-answers.md`.

## 6. After upload

- [ ] Note the package name (game, target, date, commit) and the form version in the game's own release notes.
- [ ] Keep the uploaded package folder until the portal accepts the game.

## 7. Portal requirements (survey of 2026-12-08)

Source: `~/Documents/Projekty/hry/pruzkum/PORTALY-POZADAVKY.md` (CrazyGames and Poki documentation read on 2026-12-08; verify the current wording before each release). **[CG]** CrazyGames only, **[POKI]** Poki only, **[BOTH]** both.

Done by the template (kept by tests, nothing to do unless a game changes it): first launch straight into level 1 and the title screen on later visits; pause on P, Space and Escape; no own full screen button (`release:check` rejects the Fullscreen API); language from the portal SDK (CrazyGames `systemInfo.locale`, Poki `getLanguage()`), then the browser, then English; no own ad timer, ads never after a loss and not in the first 5 levels; storage errors handled (the game runs from memory and warns once); fonts: system stack, `release:check` rejects external hosts; shell fits the Poki 16:9 sizes (640 x 360, 836 x 470, 1031 x 580); a skippable tutorial through `services.tutorial.offerSkip` (the game must use it); reward button with the clapper icon, never green; two cover sets and a video that starts with the cover and has no cursor.

Per game, before each release:

### Technical
- [ ] [CG] First download (until the first `gameplayStart`) at most 50 MB (mobile homepage 20 MB), at most 250 MB in total, at most 1 500 files; relative paths only; upload the FOLDER with `index.html`.
- [ ] [POKI] As small as possible, loading in under 10 s, progressive loading (menu, tutorial and level 1 first, the rest in the background). [BOTH] Aim for a build under 20 MB.
- [ ] [POKI] No external requests (fonts, images, sounds, libraries are bundled; exceptions only via Settings -> CSP; never Google Analytics).
- [ ] [CG] Works in Chrome and Edge, smooth on a 4 GB Chromebook. Physics step by time, not by frame (same at 144/165 Hz).
- [ ] [CG] Device type from the SDK (`systemInfo.device.type`), not from `ontouchstart`/`maxTouchPoints`. [POKI] Force mobile controls on tablets.
- [ ] [CG] `user-select: none` on the body; iOS audio `audioContext.resume()` on `touchend`/`click` after returning to the app (the template unlocks audio on every gesture; check the game's own audio); safe areas in the CrazyGames app.
- [ ] [POKI] Scrolling inside the game never scrolls the portal page.
- [ ] [BOTH] No development tools, debug code or test hooks in the build (`release:check`). Sitelock, if any, allows every portal domain including the apps.

### SDK and events
- [ ] [POKI] `gameplayStart` on the first player input (not on load), `gameplayStop` at every interruption (pause, menu, level end, cutscene); never the same event twice; no events during an ad. (The shell does this; check the game's own interruptions.)
- [ ] [CG] `loadingStart`/`loadingStop` (done by the template). Mute through the SDK (done).
- [ ] [BOTH] Progress: [CG] Data module (choose Progress Save in the form); [POKI] save, or say clearly that the game does not save.
- [ ] [POKI] External links only through `PokiSDK.openExternalLink()`.

### Ads (Full Launch / Poki)
- [ ] [BOTH] Only portal SDK ads, no other ad systems or in-app purchases. Never during play, only at a natural transition. [CG] Not on a navigation button (menu, settings, shop). [POKI] `commercialBreak()` only when returning to play (next level start), not when leaving to the level select.
- [ ] [BOTH] The game stays stopped and input blocked (spinner) from the request until `adFinished`/`adError`. Sound is muted when the ad really starts. An unfilled ad (`adError`, on CG also `adCooldown`) never breaks the game.
- [ ] [BOTH] Rewarded ad: voluntary, the plain "continue" next to or above it at least as large, clapper icon, [POKI] never a green button, never two ads for one reward, no reward after `adError`, the reward is shown clearly after `adFinished`. A level must never be passable only through an ad.
- [ ] [CG] An alternative to the ad (e.g. buy the reward with coins). [POKI] No second currency (gems and coins).
- [ ] [BOTH] The game plays normally with an ad blocker. [POKI] No own adblock messages. [CG] No clickable-looking ad button without effect.
- [ ] [CG] Banners only on screens open at least 5 s, never during play, at most 2.

### Gameplay, tutorial, UI
- [ ] [POKI] A safe start: the first levels are almost impossible to lose. [BOTH] Clear goal, intuitive and consistent controls.
- [ ] [BOTH] Tutorial in the game with pictures and gestures instead of text, gradual (new elements in the first levels), skippable; cutscenes skippable.
- [ ] [CG] Readable at devicePixelRatio 1 on iframe sizes 821 x 462, 907 x 510, 1077 x 606, 1216 x 684, 1280 x 720, 1366 x 768, 1536 x 864, 1920 x 1080, mobile 800 x 450, tablet 1080 x 607.
- [ ] [BOTH] Mouse, keyboard and touch (on mobile). [POKI] Alternatives to WASD (mouse only, drag). [CG] Keys by layout (`KeyboardEvent.code`, AZERTY); no Ctrl/Cmd+W.
- [ ] [BOTH] English is mandatory, translations of good quality. Buttons clearly labelled, no delay, never sized to push the player towards an ad.
- [ ] [CG] No cross-promotion of other games or platforms (exceptions: next parts of a series, community in the menu, a Steam link for desktop games); never App Store links. [POKI] No studio logo except on the loading screen, no splash screens, no outgoing links.
- [ ] [BOTH] No chat (Poki: emoji instead), no login through Google/Facebook/e-mail. [CG] Only "Login with CrazyGames", not as the main button.
- [ ] [BOTH] When the game collects personal data beyond the SDK: a notice with the Privacy Policy (not a pop-up over the game).

### Content and originality
- [ ] [CG] PEGI 12 (audience 13+). [POKI] All ages: no bullying, stereotypes, graphic violence, long-lasting scary themes, sexual content, gambling, alcohol, tobacco.
- [ ] [BOTH] No clones or foreign IP. Poki judges art style, core mechanic, progression and economy, UI/icons/sounds, characters, name and cover; templates and asset flips are not enough.
- [ ] [POKI] Crowded genres may be refused even when the game is good: have an angle that is not yet on Poki.
- [ ] [CG] An original, unmistakable name ("Super Chess" yes, "Chess" no).
- [ ] [POKI] AI: art reworked into one style, no watermarks or prompt text, every level tested; be able to show the tools, process and prompts (keep `docs/decisions` and the prompts).
- [ ] [BOTH] Sharp, consistent graphics and consistent volume. Most common Poki rejections: bugs, long loading, confusing UX, inconsistent graphics.

### Covers and videos
- [ ] [POKI] Cover: one striking object in motion, shows the real game, contrast, no frame. [CG] Main character or object and a big stylized title, simple, not a bare screenshot, no "New"/"Play" text.
- [ ] [CG] Video 15-20 s, at most 50 MB, 1080p 16:9 and 2:3, starts with the static cover, no sound, no black bars or transitions, no cursor, no "Play now", not sped up, the most interesting moments. [POKI] The animated preview is needed from Soft Release and before the global release.

### Portal differences to remember
- Poki: curated, mostly mobile players, 16:9 mandatory, web-exclusive for 5 years by default (a non-exclusive deal is a one-off fee without revenue share); a game already published elsewhere gets only the non-exclusive deal, so go to Poki first. CrazyGames: anybody uploads, Basic Launch 7-21 days (at least 500 plays) then Full Launch; desktop is the main device.
- Pause key conflict is solved in the template (P and Space, Escape as an extra): on CrazyGames Escape also leaves full screen.
