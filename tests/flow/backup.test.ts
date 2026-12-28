import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { SITE } from './server'
import { logOnFailure, useSession } from './session'

const session = useSession()

it('descarga un respaldo y lo restaura', async () => {
  logOnFailure(session)
  const { app, page } = session
  await page.goto(app.url)
  await page.getByLabel('Dirección del sitio').fill(SITE.url)
  await page.getByRole('button', { name: 'Capturar', exact: true }).click()
  await page.getByRole('button', { name: 'Navegador' }).click()
  await page.waitForURL(/\/editor\/[0-9a-f-]{36}$/)
  await page.getByRole('link', { name: 'Screenshot Studio' }).click()

  const waiting = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Descargar respaldo' }).click()
  const file = await waiting
  expect(file.suggestedFilename()).toMatch(/^screenshot-studio-\d{4}-\d\d-\d\d\.zip$/)
  const path = await file.path()

  await page.getByRole('button', { name: 'Borrar sitio.test' }).click()
  await page.getByRole('button', { name: 'Borrar', exact: true }).click()
  await page.getByRole('heading', { name: 'Recientes' }).waitFor({ state: 'detached' })

  const restore = page.getByLabel('Restaurar respaldo')
  const wrong = join(app.dataDir, 'otro.zip')
  await writeFile(wrong, 'esto no es un ZIP')
  await restore.setInputFiles(wrong)
  await page.getByRole('alert').getByText('Ese archivo no es un respaldo de Screenshot Studio.').waitFor()

  await restore.setInputFiles(path)
  await page.getByRole('dialog').getByText('tiene 1 composición y 0 plantillas').waitFor()
  await page.getByRole('button', { name: 'Reemplazar todo' }).click()
  await page.getByText('Listo: 1 composición').waitFor()
  // Con su imagen, que también volvió
  const image = page.getByRole('link', { name: 'sitio.test' }).locator('img').first()
  await image.waitFor()
  expect(await image.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBe(800)
}, 90_000)

it('un respaldo grande llega por partes, y una fuera de lugar se rechaza', async () => {
  const { app, page } = session
  const { request } = page.context()
  const zip = await (await request.get(`${app.url}/api/backup`)).body()
  const { id } = await (await request.post(`${app.url}/api/backup`)).json()
  const url = `${app.url}/api/backup/${id}`
  const half = Math.floor(zip.length / 2)
  const send = async (at: number, data: Buffer) => (await request.put(`${url}?at=${at}`, { data })).status()
  expect(await send(0, zip.subarray(0, half))).toBe(204)
  expect(await send(0, zip.subarray(0, half))).toBe(409)
  // Sin revisarlo antes no se puede aplicar
  expect((await request.post(url)).status()).toBe(409)
  expect(await send(half, zip.subarray(half))).toBe(204)
  expect(await (await request.get(url)).json()).toMatchObject({ compositions: 1, images: 1 })
}, 30_000)
