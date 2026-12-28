import { beforeAll, expect, it } from 'vitest'
import { SITE } from './server'
import { logOnFailure, useSession } from './session'

const session = useSession()

beforeAll(async () => {
  const { app, page } = session
  await page.goto(`${app.url}/templates?url=${encodeURIComponent(`${SITE.url}estorbos`)}`)
  await page.getByRole('button', { name: 'Navegador', exact: true }).click()
  await page.waitForURL(/\/editor\/.+/)
}, 60_000)

it('el panel empieza por lo que se muestra y recuerda si «Ajuste fino» quedó abierto', async () => {
  logOnFailure(session)
  const { page } = session
  const panel = page.getByRole('complementary', { name: 'Escena seleccionada' })
  const order = ['Escenas', 'Sitio o imagen', 'Marco', 'Ángulo', 'Escala y posición', 'Ajuste fino']
  const tops = await Promise.all(order.map(async name => (await panel.getByText(name, { exact: true }).first().boundingBox())!.y))
  expect(tops).toEqual([...tops].sort((a, b) => a - b))

  const turn = page.getByRole('slider', { name: 'Girar' })
  expect(await turn.isVisible()).toBe(false)
  await panel.getByText('Ajuste fino', { exact: true }).click()
  await turn.waitFor()
  // El navegador avisa de que se abrió un instante después de mostrarlo
  await page.waitForFunction(() => localStorage.length > 0)
  await page.reload()
  await turn.waitFor()
}, 30_000)

it('cada Elemento oculto se vuelve a mostrar por separado, y el último se deshace', async () => {
  logOnFailure(session)
  const { page } = session
  const image = page.locator('.composition [data-scene] img[src*="captures"]')
  const first = await image.getAttribute('src')
  await page.getByRole('button', { name: 'Ocultar algo del sitio' }).click()
  const dialog = page.getByRole('dialog', { name: 'Ocultar algo del sitio' })
  const surface = dialog.getByRole('application')
  const hidden = dialog.getByRole('listitem')
  const hide = async (at: number) => {
    const { width, height } = (await surface.boundingBox())!
    await surface.click({ position: { x: width * at, y: height * 0.1 } })
  }
  await hide(0.1)
  await hidden.getByText('Oferta de verano').waitFor()
  await hide(0.9)
  await hidden.getByText('Elemento 2').waitFor()

  await dialog.getByRole('button', { name: 'Mostrar Oferta de verano' }).click()
  await hidden.getByText('Elemento 1').waitFor()
  expect(await hidden.count()).toBe(1)

  await page.keyboard.press('ControlOrMeta+z')
  await dialog.getByText('Lo que ocultes aparecerá aquí.').waitFor()
  await dialog.getByRole('button', { name: 'Listo' }).click()
  // Todo está como al principio, sin haber tenido que capturarlo otra vez
  expect(await image.getAttribute('src')).toBe(first)
}, 60_000)
