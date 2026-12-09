# Portal Game Template

Shared starting point for casual puzzle games released on CrazyGames and Poki. A new game copies the template and adds its own rules, levels and art; the platform adapters, saved profile, language, sound, vibration, shell screens, level tools and release tooling come with it.

The game layer is separated by a renderer-independent contract (`src/game/contract.ts`), so a game may draw with the DOM, a 2D canvas or WebGL. The included demo game (`src/demo/`, one level, drawn into a canvas) passes CI and the CrazyGames build.

## What the template contains

- Platform adapters for local play, CrazyGames and Poki, with the SDK loaded within a time budget (`src/platform/`).
- Saved profile with versions and migration, Progress Save on CrazyGames (`src/save/`).
- Language by browser with English and Czech texts (`src/i18n/`), sound with two buses and muting, vibration (`src/audio/`, `src/haptics/`).
- Shell: frame and full-screen background, title, level select (worlds of 20), settings, pause, level result, daily reward (`src/shell/`, `src/styles/`).
- Level tools: solver, generator, difficulty ordering and verification (`tools/levels/`).
- Release tools: portal builds, package check, preview videos and screenshots (`tools/release/`), checklist and form templates (`docs/release/`).
- CI (lint, typecheck, tests, all builds, release check, e2e in Chromium and WebKit) and a GitHub Pages workflow for a test preview.

## Start a new game

1. Copy the repository (or use it as a GitHub template) and run `npm ci`.
2. Rename the game: `src/config.ts` (`id`, `name`, `pagesBase`; the `id` prefixes the storage keys and must not change after release), `name` in `package.json`, `<title>` in `index.html` and the `title` text in `src/i18n/en.json` and `cs.json`.
3. Replace the demo game. Create `src/<yourgame>/` (copying `src/demo/` is a fine start); it implements `GameDefinition` from `src/game/contract.ts` (create, start level, pause, resize, destroy, report the outcome, optionally `playSolution` for videos). In `src/game/index.ts` change the export to `export { yourGame as game } from '../<yourgame>/index.ts'`; nothing else imports the game. Then delete `src/demo/` and handle everything that depended on it:
   - `src/demo/rules.test.ts`: move it next to your rules and rewrite it, or delete it.
   - `e2e/demo.spec.ts`: rewrite it against your board (it imports the demo's `board.ts`, `rules.ts`, `levels.json` and `index.ts`), or delete it. Then fix the comment in `e2e/smoke.spec.ts` that points to it.
   - `e2e/smoke.spec.ts` runs your real game and expects it to draw into a `<canvas>` inside `.game-host`, sized to the host times `devicePixelRatio` (the first, second and last test wait for that canvas). A canvas or WebGL game (Three.js with `setPixelRatio`) passes as it is. A game drawn with DOM elements changes the `.game-host canvas` locators to an element of its own and drops the backing-size checks. The level count and `playSolution` come from the game itself: the test refuses level `levelCount + 1` and accepts a game without `playSolution`.
   - Nothing else in `e2e/` needs a change: `screens`, `level-select`, `frame` and `portal` run the shell around the contract-only test game (`e2e/support/testGame.ts`) and read the game's name and storage key from `src/config.ts`.
4. Levels: put the rules into a `Puzzle` (`tools/levels/contract.ts`) and a campaign file like `src/demo/levels/campaign.ts`. In `tools/levels/campaigns.ts` replace the demo import and the demo entry with yours (`{ settings: yourCampaign, levelCount: yourLevels.length }`). Two test files still import the demo campaign: `tools/levels/verify.test.ts` (the "verification reports broken files" test) and `tools/levels/campaign.test.ts` (the first two tests: the 120-level demo curve and the same seed). Point them at your campaign and adapt the numbers and element names, or delete the demo-specific tests; the generic tests there stay. Then `npm run levels:generate` writes `levels.json`, `npm run levels:verify` checks every solution (it is part of `npm test` and does not generate again) and `npm run levels:check` confirms that `levels.json` is exactly what `levels:generate` writes; run it after every change to the rules, the generator or the campaign settings. `npm run levels:verify`, `npm run levels:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` must all pass before the next step; `grep -rn "src/demo\|demo/" src tools e2e` must find no import of the demo.
   - Title screen: optionally add `createTitleScene(host, services)` to the `GameDefinition` (`src/demo/titleScene.ts` shows it). It draws an animated scene (DOM, canvas or WebGL) into the host that fills the screen behind the title and returns `resize`, `resume` and `pause`; the template resumes it while the title screen is visible and pauses it otherwise, and with `prefers-reduced-motion` the game draws a still picture. Without the hook the title shows the backdrop pictures. The title shows the name, one big Play button, and icon buttons for the levels and settings, so draw the scene light, calm and with nothing important under the centre column.
5. Compare the look with 10 recently approved games of the same category on CrazyGames and record it in `docs/design/COMPARISON.md` before the style is locked (mandatory step and appearance rules: section 0 of `docs/release/CHECKLIST.md`). Graphics and background: draw in your game; replace `src/assets/backdrop-landscape.svg` and `backdrop-portrait.svg`; recolour the shell in `src/styles/tokens.css`. Rules: `docs/design/README.md`.
6. Music: put `.ogg` and `.m4a` files into `public/audio/` and list them in `musicFiles` in `src/audio/index.ts`. Sound effects are synthesized; try them at `/sounds.html` in development.
7. Texts: add keys to both `src/i18n/en.json` and `cs.json` (the test requires the same keys); never write player-facing text in code.
8. Pages preview: `pagesBase` in `src/config.ts` is `/<repository name>/`; pushing to `main` or `release/**` deploys it (`.github/workflows/pages.yml`).
9. Full-screen ads: `interstitial` in `src/config.ts` holds the one rule the template keeps (never after a loss, none in the first 5 levels). There is no timer or counter of our own: the portal decides how often an ad shows (CrazyGames at most one per 3 minutes, Poki on its own). Do not add one.
   - Rewarded buttons: use `rewardedActionButton` (clapper icon, never green) and always put the plain "continue" action next to it, at least as large. A level must never be passable only through an ad.
   - Tutorial: show it in the game with pictures and gestures, and call `services.tutorial.offerSkip(onSkip)` so the player can skip it (portals require it); remember the skip in the game's own data.
   - Keys: the shell pauses on P, Space and Escape (Escape alone would only work on Poki; CrazyGames ends full screen with it). A game that needs Space for its own action must tell the player how to pause with P.
   - No full-screen button of your own (the portals provide it; `release:check` fails a build that calls the Fullscreen API) and no external fonts or files (Poki): bundle fonts in `public/fonts/`.
   - Language comes from the portal when it reports one (CrazyGames locale, Poki `getLanguage()`), then the browser, then English.
10. Release: follow `docs/release/CHECKLIST.md`.

## Run locally

Use the Node.js version in `.nvmrc` (`nvm use`), then:

```sh
npm ci
PORT=5173 npm run dev
```

With `PORT` set, Vite fails instead of moving to another port, so parallel copies never meet on one server. `/sounds.html` is a development-only sound board and is never part of a build.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server (`PORT`) |
| `npm run lint`, `typecheck`, `test` | oxlint, TypeScript, unit tests (including `levels:verify`) |
| `npm run test:e2e` | Playwright in Chromium and WebKit; own dev server on `E2E_PORT` (default 43210) |
| `npm run build` | GitHub Pages build to `dist/` (base path from `src/config.ts`); empties `dist/` |
| `npm run build:crazygames` | CrazyGames Basic Launch (no ads) to `dist/crazygames/` |
| `npm run build:crazygames:full` | CrazyGames Full Launch (ads) to `dist/crazygames-full/` |
| `npm run build:poki` | Poki to `dist/poki/` |
| `npm run build:all` | All of the above in the right order |
| `npm run release:check [folder…]` | Checks portal folders (default: the three above) |
| `npm run release:package -- <target>` | Builds one target and copies it to `release/<id>-<target>-<date>-<commit>/` |
| `PORT=<port> npm run media:video -- --level <n>` | Records the two preview videos to `release/media/` |
| `PORT=<port> npm run media:screens -- --level <n>` | Takes title, level select and level screenshots to `release/media/` |
| `npm run levels:generate` | Generates every registered campaign and writes its `levels.json` |
| `npm run levels:verify` | Checks the delivered levels without generating them again (part of `npm test`) |
| `npm run levels:check` | Fails when a `levels.json` differs from what `levels:generate` writes |

`.env.example` lists every environment variable. Every parallel copy needs its own `PORT` and `E2E_PORT`.

## Portal builds

Each portal target is a FOLDER with `index.html` in its root and relative paths only (CrazyGames does not take a ZIP). `npm run build` writes to `dist/` and empties it, so it must run before the portal builds, which write to `dist/<target>/` and empty only their own folder. `build:all` and CI keep this order. `release:check` then fails with a clear message on: missing `index.html`, absolute paths (in HTML, CSS, JS, SVG, JSON and web manifests, every `srcset` candidate included) or addresses other than the official SDK scripts, more than 1 500 files, more than 50 MB (warning above 20 MB), `__gameTest` hooks, `sounds.html` and source maps. `release:package` builds one target, copies it to `release/` and runs the same check.

## Preview videos and screenshots

`media:video` and `media:screens` start the development server themselves (`PORT` is required, as the hooks they use exist only in the dev build), open Chromium and drive the game only through `window.__gameTestControl` (`openLevel`, `playSolution`; see "Testovací háčky" in `docs/plan/API.md`). They click nothing inside the game, so they work for any renderer. The videos are 1920x1080 and 1080x1620, 15-20 s, H.264 without sound, and start in a playable level. When the solution is shorter than the video, the next level (or the first after the last) is played on. They need `ffmpeg` and `ffprobe` on `PATH`; after recording, `ffprobe` checks size, length and codec. CI does not record videos.

Known limit: WebGL in headless Chromium uses software rendering, which may be slow or look different from a real GPU. It is not verified yet; the first 3D game on the template will show it. If the video stutters, record with a visible browser: add `--headed`.

## Where things are

- `src/config.ts`: the game's identity.
- `docs/plan/API.md`: the contracts between the template's parts and the test hooks.
- `docs/release/CHECKLIST.md`: release steps; `crazygames-form.md` and `qa-answers.md`: text templates.
- `docs/design/README.md`: visual rules of the shell.
- `docs/design/STYLE.md`, `FEEL.md`, `variants/`, `approved/`, `assets/ASSETS.md`: the game's design bible, feel spec, appearance variants, the chosen variant and the image list with prompts. Filled in by the Design phase (agent kit, `visual-designer`) before any code that changes the look.
- `docs/specs/<area>/`: behaviour specifications and task lists.
- `docs/plan/INVENTORY.md`: what the template takes from Parcel Pull, Dockside Jam and Postcard Trail.
- `docs/decisions/`: decisions, starting with the stack (`0001-stack.md`).
