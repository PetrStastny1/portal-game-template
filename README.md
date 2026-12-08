# Portal Game Template

Shared starting point for casual puzzle games released on CrazyGames and Poki. A new game copies the template and adds its own rules, levels and art; the platform adapters, saved profile, language, sound, vibration, shell screens, level tools and release tooling come with it.

The game layer is separated by a renderer-independent contract (`src/game/contract.ts`), so a game may draw with the DOM, a 2D canvas or WebGL.

## Run locally

Use the Node.js version in `.nvmrc` (`nvm use`), then:

```sh
npm ci
npm run dev
```

Open the address Vite prints. Set `PORT` to choose the dev server port (`PORT=5201 npm run dev`); with `PORT` set, Vite fails instead of moving to another port. `/sounds.html` is a development-only sound board and is never part of a build.

`npm run build` writes the GitHub Pages build to `dist/` with the base path from `src/config.ts` (`pagesBase`). `npm run preview` serves it locally.

## Verify

```sh
npx playwright install chromium webkit
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Playwright starts its own dev server on port 43210 and runs in Chromium and WebKit. Set `E2E_PORT` to use another port, for example when two copies run side by side. `.env.example` lists every environment variable.

## Where things are

- `src/config.ts`: the game's identity (storage key prefix, name, languages, world size, Pages path).
- `docs/plan/API.md`: the contracts between the template's parts.
- `docs/plan/INVENTORY.md`: what the template takes from Parcel Pull, Dockside Jam and Postcard Trail.
- `docs/decisions/`: decisions, starting with the stack (`0001-stack.md`).
