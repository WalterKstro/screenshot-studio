import { backgrounds, createComposition, type Background, type Capture } from '~~/shared/composition'
import { normalizeUrl } from '~~/shared/url'

let request = 0

/** Estado de la Composición en curso. Aún no se guarda: vive mientras la página esté abierta. */
export function useStudio() {
  const url = useState('url', () => '')
  const status = useState<'idle' | 'capturing' | 'ready' | 'error'>('status', () => 'idle')
  const error = useState('error', () => '')
  const capture = useState<Capture | null>('capture', () => null)
  const background = useState<Background>('background', () => backgrounds[0]!.value)
  const exporting = useState('exporting', () => false)
  const exportError = useState('exportError', () => '')

  const composition = computed(() => createComposition(background.value, capture.value))

  function explain(e: unknown) {
    const { statusCode, data } = e as { statusCode?: number, data?: { message?: string } }
    if (statusCode === 401) navigateTo('/login')
    return data?.message || 'No hay conexión con el servidor. Inténtalo de nuevo.'
  }

  /** Devuelve false si la dirección no es válida; en ese caso no empieza nada. */
  function start(input: string) {
    const normalized = normalizeUrl(input)
    if (!normalized) return false
    const current = ++request
    url.value = normalized
    status.value = 'capturing'
    error.value = exportError.value = ''
    capture.value = null
    $fetch<Capture>('/api/captures', { method: 'POST', body: { url: normalized, device: 'macbook-pro-14' } })
      .then((result) => {
        if (current !== request) return
        capture.value = result
        status.value = 'ready'
      })
      .catch((e) => {
        if (current !== request) return
        error.value = explain(e)
        status.value = 'error'
      })
    return true
  }

  async function download() {
    exporting.value = true
    exportError.value = ''
    try {
      const blob = await $fetch<Blob>('/api/export', { method: 'POST', body: composition.value, responseType: 'blob' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `${new URL(url.value).hostname.replace(/^www\./, '')}.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    }
    catch (e) {
      // Con responseType blob, el mensaje del servidor llega sin interpretar
      exportError.value = (e as { statusCode?: number }).statusCode === 401
        ? explain(e)
        : 'No se pudo generar la imagen. Inténtalo de nuevo.'
    }
    finally { exporting.value = false }
  }

  return { url, status, error, capture, background, composition, exporting, exportError, start, download }
}
