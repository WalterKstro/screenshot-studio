import { expect, it } from 'vitest'
import { SITE } from './server'
import { logOnFailure, useSession } from './session'

const session = useSession()

it('otro grupo empezado antes de terminar el primero no descarta lo pendiente', async () => {
  logOnFailure(session)
  const { app, page } = session
  const start = async (paths: string[], template: string) => {
    await page.getByRole('button', { name: 'Capturar varios sitios con el mismo estilo' }).click()
    await page.getByLabel('Direcciones de los sitios').fill(paths.map(path => SITE.url + path).join('\n'))
    await page.getByRole('button', { name: 'Elegir plantilla' }).click()
    await page.getByRole('button', { name: template, exact: true }).click()
  }
  await page.goto(app.url)
  // La imagen lenta mantiene ocupado al primer grupo
  await start(['imagen', 'uno'], 'Laptop')
  await start(['dos', 'chat'], 'Navegador')
  await page.getByText('4 de 4 listos.').waitFor({ timeout: 60_000 })
  const saved = await (await page.context().request.get(`${app.url}/api/compositions`)).json() as { document: { url: string, scenes: { frame: { type: string } }[] } }[]
  // Cada grupo con su Plantilla
  const frame = (path: string) => saved.find(c => c.document.url === SITE.url + path)?.document.scenes[0]!.frame.type
  expect(['imagen', 'uno', 'dos', 'chat'].map(frame)).toEqual(['device', 'device', 'browser', 'browser'])
}, 90_000)
