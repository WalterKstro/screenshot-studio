import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PASSWORD = 'una-clave-de-prueba'
/** Colores del sitio de ejemplo: distintos según el ancho, para saber con qué pantalla se capturó */
export const SITE = { url: 'http://sitio.test/', desktop: '#1f8a5b', phone: '#c2410c' }
/** Lo que algunas páginas del sitio ponen encima */
export const EXTRA = { notice: '#ff0000', image: '#2563eb', chat: '#eab308' }

const cover = 'position:fixed;inset:0;margin:auto;width:70vw;height:70vh'
const pages: Record<string, string> = {
  '/': '',
  // El aviso llega tarde, como en los sitios reales
  '/aviso': `<script>setTimeout(() => document.body.insertAdjacentHTML('beforeend', '<div style="${cover};background:${EXTRA.notice}">Usamos cookies <button>Aceptar</button></div>'), 300)</script>`,
  '/imagen': `<img src="/lenta.svg" alt="" style="${cover}">`,
  '/uno': '',
  '/dos': '',
  '/caido': '',
  '/desconfiado': '',
  // Uno dice algo y el otro no
  '/estorbos': `<div style="position:fixed;left:0;top:0;width:40vw;height:40vh;background:${EXTRA.chat}">Oferta de verano</div><div style="position:fixed;right:0;top:0;width:40vw;height:40vh;background:${EXTRA.notice}"></div>`,
  '/chat': `<div style="${cover};background:${EXTRA.chat}">Hola, ¿te ayudamos?</div>`,
}
/** Más que lo que se espera a que un sitio deje de pedir cosas */
const SLOW = 6_000

const root = fileURLToPath(new URL('../..', import.meta.url))

async function listen(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return (server.address() as AddressInfo).port
}

async function freePort() {
  const server = createServer()
  const port = await listen(server)
  await new Promise(resolve => server.close(resolve))
  return port
}

/** Arranca la app ya construida, con datos temporales, y un sitio de ejemplo que capturar. */
export async function startApp() {
  if (!existsSync(join(root, '.output/server/index.mjs'))) throw new Error('Falta construir la app: bun run build')
  const visited = new Set<string>()
  /** Con `down`, el sitio de ejemplo deja de responder bien */
  const status = { down: false }
  const site = createServer((request, response) => {
    const path = request.url ?? '/'
    if (path === '/lenta.svg') {
      response.setHeader('content-type', 'image/svg+xml')
      setTimeout(() => response.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" preserveAspectRatio="none"><rect width="1" height="1" fill="${EXTRA.image}"/></svg>`), SLOW)
      return
    }
    if (status.down) return void response.writeHead(503).end()
    // Falla la primera vez que se visita, como un sitio caído por un momento
    if (path === '/caido' && !visited.has(path)) {
      visited.add(path)
      return void response.writeHead(503).end()
    }
    // Rechaza a los navegadores automáticos, como hacen algunos sitios detrás de Cloudflare
    if (path === '/desconfiado' && request.headers['user-agent']?.includes('Headless')) return void response.writeHead(403).end()
    if (pages[path] === undefined) return void response.writeHead(404).end()
    response.setHeader('content-type', 'text/html; charset=utf-8')
    response.end(`<!doctype html><html lang="es"><meta name="viewport" content="width=device-width"><title>Sitio de ejemplo</title>
      <style>body{margin:0;background:${SITE.desktop}}@media(max-width:600px){body{background:${SITE.phone}}}</style><body>${pages[path]}</body></html>`)
  })
  const sitePort = await listen(site)
  const port = await freePort()
  const dataDir = await mkdtemp(join(tmpdir(), 'screenshot-studio-'))
  const app = spawn('bun', ['--preload', join(root, 'tests/flow/network.ts'), join(root, '.output/server/index.mjs')], {
    cwd: dataDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: String(port),
      EXAMPLE_SITE_PORT: String(sitePort),
      NUXT_APP_PASSWORD: PASSWORD,
      NUXT_DATA_DIR: dataDir,
      // Los realistas se descargan de internet (ADR 0004)
      NUXT_PUBLIC_REALISTIC_FRAMES: 'false',
    },
  })
  let log = ''
  for (const stream of [app.stdout, app.stderr]) stream.on('data', (text) => { log += text })
  const exited = new Promise<void>((resolve) => {
    app.once('exit', () => resolve())
    app.once('error', (error) => { log += error; resolve() })
  })

  const stop = async () => {
    app.kill()
    site.closeAllConnections()
    site.close()
    await exited
    await rm(dataDir, { recursive: true, force: true })
  }

  const url = `http://127.0.0.1:${port}`
  const until = Date.now() + 20_000
  while (!await fetch(`${url}/api/health`).then(r => r.ok, () => false)) {
    if (app.exitCode !== null || Date.now() > until) {
      await stop()
      throw new Error(`La app no arrancó:\n${log}`)
    }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  return { url, sitePort, dataDir, status, stop, log: () => log }
}
