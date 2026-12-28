import { expect, it } from 'vitest'
import { SITE } from './server'
import { logOnFailure, useSession } from './session'

const session = useSession()

it('volver a las Plantillas y elegir otra cambia la misma Composición, y se deshace', async () => {
  logOnFailure(session)
  const { app, page } = session
  const count = async () => (await (await page.context().request.get(`${app.url}/api/compositions`)).json() as unknown[]).length
  const capture = async (template: string) => {
    await page.goto(app.url)
    await page.getByLabel('Dirección del sitio').fill(SITE.url)
    await page.getByRole('button', { name: 'Capturar', exact: true }).click()
    await page.getByRole('button', { name: template, exact: true }).click()
  }
  const saved = async () => {
    await page.waitForURL(/\/editor\/[0-9a-f-]{36}$/)
    await page.getByRole('status').getByText('Guardado', { exact: true }).waitFor()
  }
  const frame = (name: string) => page.getByRole('radio', { name, exact: true })
  const background = (name: string) => page.getByRole('group', { name: 'Tipo de fondo' }).getByText(name, { exact: true })

  await capture('Laptop')
  await saved()
  const stored = page.waitForResponse(r => r.request().method() === 'PUT' && r.ok())
  await background('Color').click()
  await stored
  const address = page.url()

  await page.goBack()
  await page.getByRole('heading', { name: 'Elige una plantilla' }).waitFor()
  const hint = await page.getByText('Tus imágenes se conservan', { exact: false }).count()
  await page.getByRole('button', { name: 'Navegador', exact: true }).click()
  await saved()
  expect(await count()).toBe(1)
  expect(hint).toBe(1)
  expect(page.url()).toBe(address)
  expect(await frame('Navegador').isChecked()).toBe(true)

  // El Historial sigue: primero se deshace la Plantilla y después el Fondo de antes
  const undo = page.getByRole('button', { name: 'Deshacer' })
  await undo.click()
  expect(await frame('MacBook').isChecked()).toBe(true)
  expect(await page.getByRole('radio', { name: 'Color', exact: true }).isChecked()).toBe(true)
  await undo.click()
  expect(await page.getByRole('radio', { name: 'Degradado' }).isChecked()).toBe(true)

  // Desde el inicio siempre es una nueva
  await capture('Laptop')
  await saved()
  expect(await count()).toBe(2)
}, 60_000)
