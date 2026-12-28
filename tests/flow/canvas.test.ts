import { beforeAll, expect, it } from 'vitest'
import { SITE } from './server'
import { logOnFailure, useSession } from './session'

const session = useSession()
const scenes = () => session.page.locator('.composition [data-scene]')
const scale = () => session.page.getByRole('spinbutton', { name: 'Escala, valor exacto' })
const undo = () => session.page.getByRole('button', { name: 'Deshacer' })
const box = async (index: number) => (await scenes().nth(index).boundingBox())!
/** La imagen y su alrededor, en la pantalla */
const canvas = async () => (await session.page.locator('.composition').boundingBox())!

beforeAll(async () => {
  const { app, page } = session
  await page.goto(app.url)
  await page.getByLabel('Dirección del sitio').fill(SITE.url)
  await page.getByRole('button', { name: 'Capturar', exact: true }).click()
  await page.getByRole('button', { name: 'Laptop y teléfono' }).click()
  await page.waitForURL(/\/editor\/.+/)
  await scenes().nth(1).locator('img').waitFor()
}, 60_000)

it('al cambiar el Tamaño las Escenas conservan su proporción, y al volver quedan igual', async () => {
  logOnFailure(session)
  const { page } = session
  const ratio = async () => (await box(1)).width / (await box(0)).width
  const [before, laptop] = [await ratio(), await box(0)]
  await page.getByText('9:16', { exact: true }).click()
  expect(await ratio()).toBeCloseTo(before, 2)
  const [image, phone] = [await canvas(), await box(1)]
  expect(phone.x + phone.width).toBeLessThanOrEqual(image.x + image.width)
  await page.getByText('16:9', { exact: true }).click()
  const after = await box(0)
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(after[side] - laptop[side])).toBeLessThan(2)
})

it('una esquina escala la Escena sin moverla de su centro, y es un solo paso del Historial', async () => {
  logOnFailure(session)
  const { page } = session
  await scenes().nth(0).click({ position: { x: 60, y: 60 } })
  const [before, was] = [await box(0), await scale().inputValue()]
  const handle = (await page.locator('[data-corner="0"]').boundingBox())!
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
  await page.mouse.down()
  await page.mouse.move(handle.x + 60, handle.y + 40, { steps: 5 })
  await page.mouse.move(handle.x + 110, handle.y + 70, { steps: 5 })
  await page.mouse.up()
  expect(Number(await scale().inputValue())).toBeLessThan(Number(was) - 10)
  const after = await box(0)
  expect(after.width).toBeLessThan(before.width)
  expect(Math.abs(after.x + after.width / 2 - before.x - before.width / 2)).toBeLessThan(2)
  await undo().click()
  expect(await scale().inputValue()).toBe(was)
})

it('el contorno y las esquinas solo se ven con el puntero o el foco en el lienzo', async () => {
  logOnFailure(session)
  const { page } = session
  const seen = () => page.locator('.selection').evaluate(e => getComputedStyle(e).visibility)
  await page.mouse.move(5, 5)
  await page.getByRole('button', { name: 'Descargar', exact: true }).focus()
  expect(await seen()).toBe('hidden')
  const { x, y, width, height } = await canvas()
  await page.mouse.move(x + width / 2, y + height / 2)
  expect(await seen()).toBe('visible')
  await page.mouse.move(5, 5)
  // Lo primero de la página lleva al lienzo, sin pasar por la cabecera ni los paneles
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await page.getByRole('link', { name: 'Ir a la composición' }).focus()
  await page.keyboard.press('Enter')
  expect(await seen()).toBe('visible')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
})

it('una Escena llevada fuera deja una parte a la vista', async () => {
  logOnFailure(session)
  const { page } = session
  const phone = await box(1)
  await page.mouse.move(phone.x + phone.width / 2, phone.y + phone.height / 2)
  await page.mouse.down()
  await page.mouse.move(1430, 890, { steps: 8 })
  await page.mouse.up()
  const [image, after] = [await canvas(), await box(1)]
  expect(image.x + image.width - after.x).toBeGreaterThan(15)
  expect(image.y + image.height - after.y).toBeGreaterThan(15)
  await undo().click()
})

it('Supr quita la Escena seleccionada, nunca la última, y se deshace', async () => {
  logOnFailure(session)
  const { page } = session
  await scenes().nth(1).click()
  await page.keyboard.press('Delete')
  expect(await scenes().count()).toBe(1)
  await page.keyboard.press('Backspace')
  expect(await scenes().count()).toBe(1)
  await page.keyboard.press('ControlOrMeta+z')
  expect(await scenes().count()).toBe(2)
  // Al escribir en un campo, Supr es del campo
  await scale().focus()
  await page.keyboard.press('Delete')
  expect(await scenes().count()).toBe(2)
})
