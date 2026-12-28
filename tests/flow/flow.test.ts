import sharp from 'sharp'
import { expect, it } from 'vitest'
import { PASSWORD, SITE } from './server'
import { colorAt, download, expectColor, logOnFailure, useSession } from './session'

// Recorre la app como lo haría una persona, con Chromium y archivos de verdad
const session = useSession({ loggedIn: false })

it('va de la dirección a la imagen descargada', async () => {
  logOnFailure(session)
  const { app, page } = session

  await page.goto(app.url)
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()

  await page.getByLabel('Dirección del sitio').fill(SITE.url)
  await page.getByRole('button', { name: 'Capturar', exact: true }).click()
  await page.getByRole('button', { name: 'Laptop y teléfono' }).click()

  await page.getByRole('group', { name: 'Tipo de fondo' }).getByText('Color', { exact: true }).click()
  await page.getByRole('textbox', { name: 'Color', exact: true }).fill('#3344cc')
  await page.keyboard.press('Enter')

  const png = await download(page)
  expect(png.name).toBe('sitio.test-3200x1800.png')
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
  const webp = await download(page)
  expect(webp.name).toBe('sitio.test-1600x900.webp')
  expect(await sharp(webp.image).metadata()).toMatchObject({ format: 'webp', width: 1600, height: 900 })
  expectColor(await colorAt(webp.image, 20, 20, 1), '#3344cc', 4)
  expectColor(await colorAt(webp.image, 735, 435, 1), SITE.desktop, 4)

  // Copiar entrega un PNG aunque el formato elegido sea otro, con el Tamaño nuevo
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: app.url })
  await page.getByText('Enlace', { exact: true }).click()
  await page.getByRole('button', { name: 'Copiar', exact: true }).click()
  await page.getByRole('button', { name: 'Copiada', exact: true }).waitFor()
  const copied = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    return [...new Uint8Array(await (await item!.getType('image/png')).arrayBuffer())]
  })
  expect(await sharp(Buffer.from(copied)).metadata()).toMatchObject({ format: 'png', width: 1200, height: 630 })
}, 90_000)
