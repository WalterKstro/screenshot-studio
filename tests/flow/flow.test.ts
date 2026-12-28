import { readFile } from 'node:fs/promises'
import { chromium, type Browser, type Page } from 'playwright'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, it, onTestFailed } from 'vitest'
import { PASSWORD, SITE, startApp } from './server'

// Recorre la app como lo haría una persona, con Chromium y archivos de verdad
let app: Awaited<ReturnType<typeof startApp>>
let browser: Browser
let page: Page

beforeAll(async () => {
  app = await startApp()
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(30_000)
}, 60_000)
afterAll(async () => {
  await browser?.close()
  await app?.stop()
})

async function download() {
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar' }).click()
  const file = await waiting
  return { name: file.suggestedFilename(), image: await readFile(await file.path()) }
}

/** Color de un punto de la imagen, en píxeles de la Composición */
async function colorAt(image: Buffer, x: number, y: number, scale: number) {
  const data = await sharp(image).extract({ left: x * scale, top: y * scale, width: 1, height: 1 }).removeAlpha().raw().toBuffer()
  return [...data]
}
const rgb = (hex: string) => [...Buffer.from(hex.slice(1), 'hex')]
function expectColor(actual: number[], hex: string, margin = 0) {
  const far = Math.max(...rgb(hex).map((value, i) => Math.abs(value - actual[i]!)))
  expect(far, `rgb(${actual}) debería ser ${hex}`).toBeLessThanOrEqual(margin)
}

it('va de la dirección a la imagen descargada', async () => {
  onTestFailed(() => console.error(app.log()))

  await page.goto(app.url)
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()

  await page.getByLabel('Dirección del sitio').fill(SITE.url)
  await page.getByRole('button', { name: 'Capturar' }).click()
  await page.getByRole('button', { name: 'Laptop y teléfono' }).click()

  await page.getByRole('group', { name: 'Tipo de fondo' }).getByText('Color', { exact: true }).click()
  await page.getByRole('textbox', { name: 'Color', exact: true }).fill('#3344cc')
  await page.keyboard.press('Enter')

  const png = await download()
  expect(png.name).toBe('sitio.test.png')
  expect(await sharp(png.image).metadata()).toMatchObject({ format: 'png', width: 3200, height: 1800 })
  // El Fondo elegido, y cada pantalla con la versión del sitio que le toca
  expectColor(await colorAt(png.image, 20, 20, 2), '#3344cc')
  expectColor(await colorAt(png.image, 735, 435, 2), SITE.desktop)
  expectColor(await colorAt(png.image, 1285, 545, 2), SITE.phone)

  // Lo guardado se abre igual y se puede volver a descargar, ahora en otro formato
  await page.waitForURL(/\/editor\/[0-9a-f-]{36}$/)
  await page.getByRole('status').getByText('Guardado', { exact: true }).waitFor()
  await page.reload()
  await page.getByText('WebP', { exact: true }).click()
  await page.getByText('1x', { exact: true }).click()
  const webp = await download()
  expect(webp.name).toBe('sitio.test.webp')
  expect(await sharp(webp.image).metadata()).toMatchObject({ format: 'webp', width: 1600, height: 900 })
  expectColor(await colorAt(webp.image, 20, 20, 1), '#3344cc', 4)
  expectColor(await colorAt(webp.image, 735, 435, 1), SITE.desktop, 4)
}, 90_000)

it('el permiso de la prueba no abre las direcciones internas', async () => {
  const { request } = page.context()
  await request.post(`${app.url}/api/login`, { data: { password: PASSWORD } })
  const response = await request.post(`${app.url}/api/captures`, { data: { url: `http://127.0.0.1:${app.sitePort}/`, viewport: 'desktop' } })
  expect(response.status()).toBe(400)
  expect((await response.json()).message).toContain('red privada')
}, 30_000)
