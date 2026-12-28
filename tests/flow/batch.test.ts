import { expect, it } from 'vitest'
import { SITE } from './server'
import { logOnFailure, useSession } from './session'

const session = useSession()

it('varios sitios con una Plantilla: una Composición por cada uno, y el que falla se reintenta', async () => {
  logOnFailure(session)
  const { app, page } = session
  await page.goto(app.url)
  await page.getByRole('button', { name: 'Capturar varios sitios con el mismo estilo' }).click()
  const field = page.getByLabel('Direcciones de los sitios')
  await field.fill(`${SITE.url}uno\nesto-no`)
  await page.getByRole('button', { name: 'Elegir plantilla' }).click()
  await page.getByText('Esta dirección no es válida: esto-no').waitFor()

  await field.fill(['uno', 'caido', 'dos', 'uno'].map(path => SITE.url + path).join('\n'))
  await page.getByRole('button', { name: 'Elegir plantilla' }).click()
  await page.getByText('Se usará para tus 3 sitios').waitFor()
  await page.getByRole('button', { name: 'Laptop', exact: true }).click()

  await page.getByRole('heading', { name: 'Algunos sitios fallaron' }).waitFor()
  await page.getByText('2 de 3 listos.').waitFor()
  const recent = page.getByRole('region', { name: 'Recientes' }).getByRole('listitem')
  await expect.poll(() => recent.count(), { timeout: 5_000 }).toBe(2)

  await page.getByRole('button', { name: 'Reintentar sitio.test/caido' }).click()
  await page.getByRole('heading', { name: 'Tus sitios están listos' }).waitFor()
  await expect.poll(() => recent.count(), { timeout: 5_000 }).toBe(3)

  // Independientes: cambiar una no cambia las demás
  const read = async () => (await (await page.context().request.get(`${app.url}/api/compositions`)).json()) as { document: { url: string, background: { type: string } } }[]
  await recent.filter({ hasText: 'sitio.test/dos' }).getByRole('link').click()
  await page.getByRole('group', { name: 'Tipo de fondo' }).getByText('Color', { exact: true }).click()
  await expect.poll(async () => Object.fromEntries((await read()).map(c => [c.document.url, c.document.background.type])), { timeout: 5_000 })
    .toEqual({ [`${SITE.url}uno`]: 'gradient', [`${SITE.url}caido`]: 'gradient', [`${SITE.url}dos`]: 'solid' })
}, 90_000)
