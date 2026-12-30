import { expect, it } from 'vitest'
import { viewportIds } from '../../shared/frames'
import { EXTRA, SITE } from './server'
import { colorAt, expectColor, logOnFailure, useSession } from './session'

const session = useSession()

/** Captura sin pasar por la interfaz y devuelve el color del centro. */
async function centerOf(path: string) {
  const { app, page } = session
  const { request } = page.context()
  const response = await request.post(`${app.url}/api/captures`, { data: { url: new URL(path, SITE.url).href, viewport: 'desktop' }, timeout: 40_000 })
  const { capture } = await response.json()
  const image = await (await request.get(`${app.url}/api/captures/${capture.id}`)).body()
  return { capture, color: await colorAt(image, 720, 450, 2) }
}

it('la Captura sale sin aviso de cookies y con las imágenes que tardan', async () => {
  logOnFailure(session)
  const notice = await centerOf('/aviso')
  expectColor(notice.color, SITE.desktop)
  const late = await centerOf('/imagen')
  expectColor(late.color, EXTRA.image)
  expect(late.capture.incomplete).toBeUndefined()
}, 60_000)

it('un sitio que rechaza navegadores automáticos se captura también en pantallas de escritorio', async () => {
  logOnFailure(session)
  const { app, page } = session
  const responses = await Promise.all(viewportIds.map(async (viewport) => {
    const response = await page.context().request.post(`${app.url}/api/captures`, { data: { url: new URL('/desconfiado', SITE.url).href, viewport }, timeout: 50_000 })
    return `${viewport}: ${response.ok() ? 'capturado' : (await response.json()).message}`
  }))
  expect(responses).toEqual(viewportIds.map(viewport => `${viewport}: capturado`))
}, 60_000)

it('el permiso de la prueba no abre las direcciones internas', async () => {
  const { app, page } = session
  const response = await page.context().request.post(`${app.url}/api/captures`, { data: { url: `http://127.0.0.1:${app.sitePort}/`, viewport: 'desktop' } })
  expect(response.status()).toBe(400)
  expect((await response.json()).message).toContain('red privada')
}, 30_000)
