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
- [ ] Interstitial rules (`interstitial` in `src/config.ts`) are the template defaults or the game's deliberate change: never after a loss, none in the first 5 levels, at most one per 3 levels and 3 minutes apart.
- [ ] CrazyGames Full Launch: interstitial between levels and the rewarded ad (hint or reward) finish and give control back.
- [ ] Poki: open the package in the [Poki Inspector](https://inspector.poki.dev/). Loading, the event sequence on a move, pause and ad, a finished and a cancelled rewarded ad.
- [ ] The game also runs with the SDK script blocked (local mode) and offline after loading.
- [ ] Phone and desktop, portrait and landscape; mouse, touch and keyboard work.

## 4. Images and videos (made by hand or by the game's own tools)

- [ ] Covers: landscape 1920 x 1080 (16:9), portrait 800 x 1200 (2:3), square 800 x 800 (1:1).
- [ ] Cover rules: only the game title as text; NOTHING in the top left corner (the portal puts the "New" label there); no frame or border, no icons, store badges or other logos, nothing blurry or pixelated.
- [ ] Preview videos: `PORT=<port> npm run media:video -- --level <n>` writes `release/media/<id>-preview-1920x1080.mp4` and `-1080x1620.mp4` (15-20 s, H.264, no sound, max 50 MB). Pick a level that looks good from its first second; the video starts in the playable level. No "Play now" text.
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
