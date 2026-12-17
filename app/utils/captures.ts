import type { Capture } from '~~/shared/composition'
import type { ViewportId } from '~~/shared/frames'

type CaptureRequest = { url: string, viewport: ViewportId, scroll: number, wait: number }

// Capturas ya hechas o en camino: cambiar de Marco o de Plantilla y volver no repite el trabajo.
// Caducan antes de que el servidor borre las que nadie usa (server/utils/cleanup.ts)
const CACHE_FOR = 12 * 3_600_000
const cache = new Map<string, { url: string, request: Promise<Capture> }>()

/** Pide una Captura, o devuelve la que ya se pidió igual. Las que fallan no se recuerdan. Solo en el navegador. */
export function requestCapture(body: CaptureRequest): Promise<Capture> {
  const key = JSON.stringify([body.url, body.viewport, body.scroll, body.wait])
  const known = cache.get(key)
  if (known) return known.request
  const request = $fetch<Capture>('/api/captures', { method: 'POST', body })
  const forget = () => { if (cache.get(key)?.request === request) cache.delete(key) }
  cache.set(key, { url: body.url, request })
  request.catch(forget)
  setTimeout(forget, CACHE_FOR)
  return request
}

/** Olvida lo capturado de un sitio, para pedirlo como está ahora. */
export function forgetCaptures(url: string) {
  for (const [key, entry] of cache) if (entry.url === url) cache.delete(key)
}

/** Mensaje para la persona. Si la sesión terminó, lleva a la entrada. */
export function explainError(e: unknown) {
  const { statusCode, data } = e as { statusCode?: number, data?: { message?: string } }
  if (statusCode === 401) navigateTo('/login')
  return data?.message || 'No hay conexión con el servidor. Inténtalo de nuevo.'
}
