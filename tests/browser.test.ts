import { expect, it, vi } from 'vitest'
import { DeadlineError, withBrowser } from '../server/utils/browser'

vi.stubGlobal('useRuntimeConfig', () => ({ chromiumSandbox: true }))

it('una página que se bloquea no deja esperando a la siguiente tarea', async () => {
  const stuck = withBrowser({}, async (browser) => {
    const page = await browser.newPage()
    await page.setContent('<p>hola</p>')
    // Como haría un sitio hostil: ocupa la página para siempre
    await page.evaluate('setTimeout(() => { while (true); }, 0)')
    await page.addStyleTag({ content: 'p{color:red}' })
  }, 2_000)
  const next = withBrowser({}, async browser => browser.isConnected())
  await expect(stuck).rejects.toThrow(DeadlineError)
  await expect(next).resolves.toBe(true)
}, 40_000)
