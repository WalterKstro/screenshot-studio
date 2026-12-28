import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import type { Composition, Format } from '~~/shared/composition'

// Permisos de un solo uso: dejan que Chromium abra /render y sus imágenes sin la contraseña
const pending = new Map<string, Composition>()
export const RENDER_HEADER = 'x-render-token'
export const pendingRender = (token: string | undefined) => (token ? pending.get(token) : undefined)

function internalOrigin() {
  return useRuntimeConfig().internalOrigin || `http://127.0.0.1:${process.env.NITRO_PORT || process.env.PORT || 3000}`
}

// Tope de píxeles de la fotografía, para limitar la memoria en Tamaños grandes
const MAX_PIXELS = 64_000_000

/** Fotografía la Composición a más densidad de la pedida y la reduce (ADR 0002). */
export async function exportComposition(composition: Composition, format: Format, scale: number) {
  const { width, height } = composition.size
  const oversample = Math.min(2, Math.sqrt(MAX_PIXELS / (width * height * scale ** 2)))
  const token = randomUUID()
  const origin = internalOrigin()
  pending.set(token, composition)
  try {
    const raw = await withBrowser('export', {}, async (browser) => {
      const context = await browser.newContext({
        viewport: composition.size,
        deviceScaleFactor: scale * oversample,
        extraHTTPHeaders: { [RENDER_HEADER]: token },
      })
      await context.route(url => url.origin !== origin, route => route.abort())
      const page = await context.newPage()
      const response = await page.goto(`${origin}/render`, { waitUntil: 'load', timeout: 30_000 })
      if (!response?.ok()) throw new Error(`/render respondió ${response?.status()}`)
      // Si falta una imagen, decode() falla: mejor un error que una Exportación incompleta
      await page.evaluate('Promise.all([...document.images].map(image => image.decode()))')
      return page.screenshot({ omitBackground: composition.background.type === 'transparent', timeout: 60_000 })
    })
    const image = sharp(raw).resize(width * scale, height * scale, { kernel: 'lanczos3', fit: 'fill' })
    // Sin submuestreo de color: el texto pequeño de colores queda nítido
    if (format === 'jpeg') return await image.flatten().jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toBuffer()
    if (format === 'webp') return await image.webp({ quality: 93, smartSubsample: true }).toBuffer()
    return await image.png().toBuffer()
  }
  finally { pending.delete(token) }
}
