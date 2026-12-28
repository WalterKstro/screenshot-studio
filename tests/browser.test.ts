import { expect, it, vi } from 'vitest'
import { DeadlineError, withBrowser } from '../server/utils/browser'

vi.stubGlobal('useRuntimeConfig', () => ({ chromiumSandbox: true }))

it('una página que se bloquea no deja esperando a la siguiente tarea', async () => {
  const stuck = withBrowser('capture', {}, async (browser) => {
    const page = await browser.newPage()
    await page.setContent('<p>hola</p>')
    // Como haría un sitio hostil: ocupa la página para siempre
    await page.evaluate('setTimeout(() => { while (true); }, 0)')
    await page.addStyleTag({ content: 'p{color:red}' })
  }, 2_000)
  const next = withBrowser('capture', {}, async browser => browser.isConnected())
  await expect(stuck).rejects.toThrow(DeadlineError)
  await expect(next).resolves.toBe(true)
}, 40_000)

it('exportar no espera a una captura en curso, y dos capturas no van a la vez', async () => {
  const done: string[] = []
  const task = (name: string, time: number) => async () => {
    await new Promise(resolve => setTimeout(resolve, time))
    done.push(name)
  }
  await Promise.all([
    withBrowser('capture', {}, task('captura larga', 3_000)),
    withBrowser('capture', {}, task('captura corta', 0)),
    withBrowser('export', {}, task('exportación', 0)),
  ])
  expect(done).toEqual(['exportación', 'captura larga', 'captura corta'])
}, 40_000)
