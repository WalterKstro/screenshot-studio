import { readFile } from 'node:fs/promises'
import { chromium, type Browser, type Page } from 'playwright'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, onTestFailed } from 'vitest'
import { PASSWORD, startApp } from './server'

/** La app, su sitio de ejemplo y una pestaña. Cada archivo de pruebas tiene los suyos, así que pueden correr a la vez. */
export function useSession({ loggedIn = true } = {}) {
  const session = {} as { app: Awaited<ReturnType<typeof startApp>>, browser: Browser, page: Page }
  beforeAll(async () => {
    session.app = await startApp()
    session.browser = await chromium.launch()
    session.page = await session.browser.newPage({ viewport: { width: 1440, height: 900 } })
    session.page.setDefaultTimeout(30_000)
    if (loggedIn) await session.page.context().request.post(`${session.app.url}/api/login`, { data: { password: PASSWORD } })
  }, 60_000)
  afterAll(async () => {
    await session.browser?.close()
    await session.app?.stop()
  })
  return session
}

/** Si la prueba falla, muestra lo que dijo el servidor. */
export const logOnFailure = (session: ReturnType<typeof useSession>) => onTestFailed(() => console.error(session.app.log()))

export async function download(page: Page) {
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar', exact: true }).click()
  const file = await waiting
  return { name: file.suggestedFilename(), image: await readFile(await file.path()) }
}

/** Color de un punto de la imagen, en píxeles de la Composición */
export async function colorAt(image: Buffer, x: number, y: number, scale: number) {
  const data = await sharp(image).extract({ left: x * scale, top: y * scale, width: 1, height: 1 }).removeAlpha().raw().toBuffer()
  return [...data]
}
const rgb = (hex: string) => [...Buffer.from(hex.slice(1), 'hex')]
export function expectColor(actual: number[], hex: string, margin = 0) {
  const far = Math.max(...rgb(hex).map((value, i) => Math.abs(value - actual[i]!)))
  expect(far, `rgb(${actual}) debería ser ${hex}`).toBeLessThanOrEqual(margin)
}
