import { expect, it } from 'vitest'
import { SITE } from './server'
import { logOnFailure, useSession } from './session'

const session = useSession()

it('el inicio alinea todo en una columna y solo explica la app la primera vez', async () => {
  logOnFailure(session)
  const { app, page } = session
  const left = async (name: string) => (await page.getByRole('heading', { name }).boundingBox())!.x
  const explanation = page.getByText('Se captura en alta resolución', { exact: false })
  await page.goto(app.url)
  await explanation.waitFor()
  expect(await left('Respaldo')).toBe(await left('¿Qué sitio quieres mostrar?'))

  await page.getByLabel('Dirección del sitio').fill(SITE.url)
  await page.getByRole('button', { name: 'Capturar', exact: true }).click()
  await page.getByRole('button', { name: 'Navegador', exact: true }).click()
  await page.waitForURL(/\/editor\/.+/)
  await page.getByRole('link', { name: 'Screenshot Studio' }).click()
  await page.getByRole('heading', { name: 'Recientes' }).waitFor()
  expect(await explanation.count()).toBe(0)
  expect(await left('Recientes')).toBe(await left('¿Qué sitio quieres mostrar?'))
  expect(await left('Respaldo')).toBe(await left('Recientes'))
}, 60_000)

it('la cabecera del editor cabe en una fila desde 1024 px', async () => {
  logOnFailure(session)
  const { page } = session
  await page.getByRole('link', { name: 'sitio.test' }).click()
  await page.getByRole('status').getByText('Guardado', { exact: true }).waitFor()
  for (const width of [1024, 1180, 1279, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    expect((await page.getByRole('banner').boundingBox())!.height, `a ${width} px`).toBeLessThan(75)
    expect((await page.getByLabel('Dirección del sitio').boundingBox())!.width, `a ${width} px`).toBeGreaterThan(180)
  }
  await page.getByRole('button', { name: 'Volver a capturar' }).waitFor()
}, 30_000)

it('avisa que en 2x tarda mientras se genera', async () => {
  logOnFailure(session)
  const { page } = session
  const notice = page.getByText('En 2x tarda unos segundos.')
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar', exact: true }).click()
  await notice.waitFor()
  await waiting
  await notice.waitFor({ state: 'detached' })
}, 40_000)
