// Starts the development server for the media tools: the test hooks they use exist only in the dev build. The port
// comes from PORT (like `npm run dev`).

import { spawn } from 'node:child_process'

export interface DevServer {
  url: string
  stop(): void
}

export async function startDevServer(): Promise<DevServer> {
  const port = process.env.PORT
  if (!port) throw new Error('Set PORT to a free port for the development server, for example PORT=5201 npm run media:video')
  const url = `http://127.0.0.1:${port}`
  // Vite runs directly, not through npm, so stopping the server stops Vite itself.
  const child =spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', port, '--strictPort'], { stdio: 'ignore' })
  const exited = new Promise<never>((_, reject) => child.once('exit', () => reject(new Error(`The dev server stopped; is port ${port} in use?`))))
  const ready = (async () => {
    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        if ((await fetch(url)).ok) return
      } catch {
        // not listening yet
      }
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    throw new Error(`The dev server did not answer on ${url} within 10 seconds`)
  })()
  try {
    await Promise.race([ready, exited])
  } catch (error) {
    child.kill()
    throw error
  }
  return { url, stop: () => child.kill() }
}
