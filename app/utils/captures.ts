import type { Capture } from '~~/shared/composition'
import type { ViewportId } from '~~/shared/frames'

export type CaptureRequest = { url: string, viewport: ViewportId, scroll: number, wait: number, hidden: string[] }

// Capturas ya hechas o en camino: cambiar de Marco o de Plantilla y volver no repite el trabajo.
// Caducan antes de que el servidor borre las que nadie usa (server/utils/cleanup.ts)
const CACHE_FOR = 12 * 3_600_000
const cache = new Map<string, { url: string, request: Promise<Capture> }>()

export const captureKey = ({ url, viewport, scroll, wait, hidden }: CaptureRequest) => JSON.stringify([url, viewport, scroll, wait, hidden])

/** Pide una Captura, o devuelve la que ya se pidió igual. Las que fallan no se recuerdan. Solo en el navegador. */
export function requestCapture(body: CaptureRequest): Promise<Capture> {
  const key = captureKey(body)
  return cache.get(key)?.request ?? keep(key, body.url, send(body).then(r => r.capture))
}

/** Una Captura igual, sin lo que hay en ese punto. Devuelve con qué volver a encontrar lo que se ocultó. */
export async function requestHiding(body: CaptureRequest, hideAt: { x: number, y: number }) {
  try {
    const { capture, hid } = await send({ ...body, hideAt })
    return { capture, selector: hid! }
  }
  catch (e) { throw new Error(explainError(e)) }
}

const send = (body: CaptureRequest & { hideAt?: { x: number, y: number } }) =>
  $fetch<{ capture: Capture, hid: string | null }>('/api/captures', { method: 'POST', body })

/** Recuerda una Captura que ya estaba guardada: si se vuelve a pedir igual, es esa y no una nueva. */
export function rememberCapture(body: CaptureRequest, capture: Capture) {
  keep(captureKey(body), body.url, Promise.resolve(capture))
}

function keep(key: string, url: string, request: Promise<Capture>) {
  const forget = () => { if (cache.get(key)?.request === request) cache.delete(key) }
  cache.set(key, { url, request })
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
