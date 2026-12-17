import type { CompositionDocument } from '~~/shared/composition'

const DELAY = 1000
let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<boolean> | null = null
// Texto del último documento que el servidor confirmó
let confirmed = ''

/** Guardado automático de la Composición en curso. Solo se usa en el navegador. */
export function useSaving() {
  const { id, saving, scenes, toDocument, restore } = useStudio()

  // Se crea al tener la primera imagen: una dirección que falla no deja rastro en recientes
  const worthSaving = () => id.value !== null || scenes.value.some(s => s.capture)
  const pending = () => scenes.value.length > 0 && worthSaving() && (id.value === null || JSON.stringify(toDocument()) !== confirmed)

  async function run() {
    while (pending()) {
      const text = JSON.stringify(toDocument())
      const request = { body: text, headers: { 'content-type': 'application/json' }, keepalive: true }
      saving.value = { status: 'saving', message: '' }
      try {
        if (id.value) await $fetch(`/api/compositions/${id.value}`, { method: 'PUT', ...request })
        else id.value = (await $fetch<{ id: string }>('/api/compositions', { method: 'POST', ...request })).id
        confirmed = text
      }
      catch (e) {
        const { statusCode } = e as { statusCode?: number }
        saving.value = statusCode === 404
          ? { status: 'deleted', message: 'Esta composición se borró en otra pestaña.' }
          : { status: 'error', message: statusCode === 401 ? 'Tu sesión terminó. Entra en otra pestaña y reintenta.' : 'No se guardaron los últimos cambios.' }
        return false
      }
    }
    if (id.value) saving.value = { status: 'saved', message: '' }
    return true
  }

  /** Guarda ya lo que falte. Devuelve false si no se pudo. */
  function flush(): Promise<boolean> {
    clearTimeout(timer)
    return running ??= run().finally(() => { running = null })
  }

  /** Espera a que paren los cambios y guarda. */
  function schedule() {
    clearTimeout(timer)
    if (pending()) timer = setTimeout(flush, DELAY)
  }

  /** Abre una Composición guardada. Lanza el error del servidor si no puede. */
  async function open(wanted: string) {
    const document = await $fetch<CompositionDocument>(`/api/compositions/${encodeURIComponent(wanted)}`)
    restore(wanted, document)
    confirmed = JSON.stringify(toDocument())
    saving.value = { status: 'saved', message: '' }
  }

  /** Si se borró en otra pestaña, la guarda como una nueva. */
  function saveAsNew() {
    id.value = null
    return flush()
  }

  return { id, saving, pending, flush, schedule, open, saveAsNew }
}
