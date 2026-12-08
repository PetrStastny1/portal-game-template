import { defineConfig, loadEnv } from 'vite'
import { gameConfig } from './src/config.ts'

export default defineConfig(({ command, isPreview, mode }) => {
  const platform = loadEnv(mode, process.cwd(), 'VITE_PLATFORM').VITE_PLATFORM
  const portalBuild = platform === 'crazygames' || platform === 'poki'
  // A fixed PORT fails instead of moving to the next free port, so parallel copies never meet on one server.
  const port = process.env.PORT ? Number(process.env.PORT) : undefined
  const server = { port, strictPort: port !== undefined }
  return {
    // GitHub Pages serves the game from /<repository>/, portals load it from their own relative path.
    base: (command === 'build' || isPreview) && !portalBuild ? gameConfig.pagesBase : './',
    server,
    preview: server,
  }
})
