import { expect, it } from 'vitest'
import { EXTRA, SITE } from './server'
import { colorAt, download, expectColor, logOnFailure, useSession } from './session'

const session = useSession()

it('oculta algo con un clic, y se deshace y rehace con el resto de los cambios', async () => {
  logOnFailure(session)
  const { app, page } = session
  await page.goto(app.url)
  await page.getByLabel('Dirección del sitio').fill(`${SITE.url}chat`)
  await page.getByRole('button', { name: 'Capturar', exact: true }).click()
  await page.getByRole('button', { name: 'Navegador' }).click()
  await page.waitForURL(/\/editor/)
  const undo = page.getByRole('button', { name: 'Deshacer' })
  const redo = page.getByRole('button', { name: 'Rehacer' })
  const center = async () => {
    await page.getByText('1x', { exact: true }).click()
    await page.getByText('PNG', { exact: true }).click()
    return colorAt((await download(page)).image, 800, 460, 1)
  }
  await page.locator('[data-scene] img').waitFor()
  expect(await undo.getAttribute('aria-disabled')).toBe('true')

  // Un cambio de Fondo, un arrastre y algo oculto: tres pasos
  await page.getByRole('group', { name: 'Tipo de fondo' }).getByText('Color', { exact: true }).click()
  await page.getByText('Ajuste fino', { exact: true }).click()
  const x = page.getByRole('spinbutton', { name: 'Horizontal, valor exacto' })
  const box = (await page.locator('[data-scene]').boundingBox())!
  await page.mouse.move(box.x + 200, box.y + 200)
  await page.mouse.down()
  await page.mouse.move(box.x + 230, box.y + 200, { steps: 6 })
  await page.mouse.move(box.x + 260, box.y + 200, { steps: 6 })
  await page.mouse.up()
  const moved = await x.inputValue()
  expect(moved).not.toBe('800')

  await page.getByRole('button', { name: 'Ocultar algo del sitio' }).click()
  await page.getByRole('application', { name: 'Captura del sitio' }).click()
  await page.getByText('Se ocultó. Puedes señalar algo más.').waitFor()
  await page.getByRole('button', { name: 'Listo' }).click()
  await page.getByText('1 elemento oculto', { exact: true }).waitFor()
  expectColor(await center(), SITE.desktop)

  await page.keyboard.press('ControlOrMeta+z')
  expectColor(await center(), EXTRA.chat)
  expect(await x.inputValue()).toBe(moved)
  await undo.click()
  expect(await x.inputValue()).toBe('800')
  await undo.click()
  expect(await page.getByRole('radio', { name: 'Textura' }).isChecked()).toBe(true)
  expect(await undo.getAttribute('aria-disabled')).toBe('true')

  for (let i = 0; i < 3; i++) await redo.click()
  expect(await redo.getAttribute('aria-disabled')).toBe('true')
  expect(await x.inputValue()).toBe(moved)
  expectColor(await center(), SITE.desktop)
}, 90_000)
