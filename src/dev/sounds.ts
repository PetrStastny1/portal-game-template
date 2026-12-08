// Development-only sound board, served by the dev server at /sounds.html and never built: Vite builds index.html only.
// The audio package fills it with every effect and music track to listen to them side by side.

import { gameConfig } from '../config.ts'

const page = document.querySelector<HTMLElement>('#sounds')
if (!page) throw new Error('Missing #sounds mount')
document.title = `${gameConfig.name} – sound board`
const heading = document.createElement('h1')
heading.textContent = document.title
page.append(heading)
