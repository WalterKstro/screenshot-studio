import { expect, it } from 'vitest'
import { SITE } from './server'
import { logOnFailure, useSession } from './session'

const session = useSession()

it('una dirección que falla se corrige en la misma página de Plantillas', async () => {
  logOnFailure(session)
  const { app, page } = session
  await page.goto(app.url)
  await page.getByLabel('Dirección del sitio').fill(`${SITE.url}no-existe`)
  await page.getByRole('button', { name: 'Capturar', exact: true }).click()
  await page.getByText('El sitio respondió con un error 404', { exact: false }).waitFor()
  const field = page.getByLabel('Dirección del sitio')
  expect(await field.inputValue()).toContain('no-existe')
  await field.fill(SITE.url)
  await page.getByRole('button', { name: 'Capturar', exact: true }).click()
  await page.getByRole('button', { name: 'Laptop', exact: true }).locator('img[src*="captures"]').waitFor()
  expect(await page.getByText('error 404', { exact: false }).count()).toBe(0)
  expect(new URL(page.url()).searchParams.get('url')).toBe(SITE.url)
}, 40_000)

it('al recapturar no se pierde de vista la imagen, y si falla vuelve la anterior', async () => {
  logOnFailure(session)
  const { app, page } = session
  await page.goto(`${app.url}/templates?url=${encodeURIComponent(SITE.url)}`)
  await page.getByRole('button', { name: 'Laptop', exact: true }).click()
  const image = page.locator('.composition [data-scene] img[src*="captures"]')
  const waiting = page.locator('.composition').getByText('Capturando…')
  const saveImage = page.getByRole('button', { name: 'Descargar', exact: true })
  await image.waitFor()
  await waiting.waitFor({ state: 'detached' })
  const first = await image.getAttribute('src')

  // Otra pantalla: mientras llega la suya se ve la anterior
  await page.getByText('iMac', { exact: true }).click()
  await waiting.waitFor()
  expect(await image.getAttribute('src')).toBe(first)
  await page.getByText('Podrás descargarla cuando termine la captura.').waitFor()
  await waiting.waitFor({ state: 'detached' })
  const second = await image.getAttribute('src')
  expect(second).not.toBe(first)

  // El sitio se cae: la imagen que ya había sigue sirviendo
  app.status.down = true
  await page.getByRole('button', { name: 'Volver a capturar' }).click()
  await page.getByText('El sitio respondió con un error 503', { exact: false }).waitFor()
  expect(await image.getAttribute('src')).toBe(second)
  expect(await saveImage.isEnabled()).toBe(true)

  // En otra pantalla la imagen anterior no corresponde
  await page.getByText('iPad', { exact: true }).click()
  await page.locator('.composition').getByText('Sin captura').waitFor()
  expect(await image.count()).toBe(0)
  expect(await saveImage.isEnabled()).toBe(false)
  await page.getByText('Falta la captura de iPad.', { exact: false }).waitFor()

  app.status.down = false
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await image.waitFor()
  await waiting.waitFor({ state: 'detached' })
  expect(await saveImage.isEnabled()).toBe(true)
}, 60_000)
