import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import type { Composition } from '~~/shared/composition'

// Permisos de un solo uso: dejan que Chromium abra /render y sus imágenes sin la contraseña
const pending = new Map<string, Composition>()
export const RENDER_HEADER = 'x-render-token'
export const pendingRender = (token: string | undefined) => (token ? pending.get(token) : undefined)

function internalOrigin() {
  return useRuntimeConfig().internalOrigin || `http://127.0.0.1:${process.env.NITRO_PORT || process.env.PORT || 3000}`
}

/** Fotografía la Composición al doble de la densidad pedida y la reduce (ADR 0002). */
export async function exportComposition(composition: Composition, scale = 2) {
  const token = randomUUID()
  const origin = internalOrigin()
  pending.set(token, composition)
  try {
    const raw = await withBrowser({}, async (browser) => {
      const context = await browser.newContext({
        viewport: composition.size,
        deviceScaleFactor: scale * 2,
        extraHTTPHeaders: { [RENDER_HEADER]: token },
      })
      await context.route(url => url.origin !== origin, route => route.abort())
      const page = await context.newPage()
      const response = await page.goto(`${origin}/render`, { waitUntil: 'load', timeout: 30_000 })
      if (!response?.ok()) throw new Error(`/render respondió ${response?.status()}`)
      // Si falta una imagen, decode() falla: mejor un error que una Exportación incompleta
      await page.evaluate('Promise.all([...document.images].map(image => image.decode()))')
      return page.screenshot({ timeout: 60_000 })
    })
    return await sharp(raw)
      .resize(composition.size.width * scale, composition.size.height * scale, { kernel: 'lanczos3' })
      .png()
      .toBuffer()
  }
  finally { pending.delete(token) }
}
