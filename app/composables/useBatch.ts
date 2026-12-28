import type { Capture } from '~~/shared/composition'
import { viewportOf, type ViewportId } from '~~/shared/frames'
import { fromTemplate, type Template } from '~~/shared/templates'

export type BatchSite = { url: string, status: 'waiting' | 'capturing' | 'done' | 'error', error: string }

// Vive fuera de las páginas: se puede editar una Composición mientras se preparan las demás
let template: Template | undefined
let running = false

const onUnload = (event: BeforeUnloadEvent) => event.preventDefault()

/** Una Composición por cada sitio, todas con la misma Plantilla. Solo se usa en el navegador. */
export function useBatch() {
  const sites = useState<BatchSite[]>('batch', () => [])
  const finished = computed(() => sites.value.filter(s => s.status === 'done').length)
  const failed = computed(() => sites.value.filter(s => s.status === 'error'))
  const working = computed(() => sites.value.some(s => s.status === 'waiting' || s.status === 'capturing'))

  async function prepare(site: BatchSite, from: Template) {
    site.status = 'capturing'
    site.error = ''
    try {
      const captures: Partial<Record<ViewportId, Capture>> = {}
      for (const viewport of new Set(from.scenes.map(s => viewportOf(s.frame)))) {
        captures[viewport] = await requestCapture({ url: site.url, viewport, scroll: 0, wait: 0, hidden: [] })
      }
      // Se guarda ya completa: si se abre enseguida, nada la cambia por detrás
      await $fetch('/api/compositions', { method: 'POST', body: fromTemplate(from, site.url, captures) })
      site.status = 'done'
    }
    catch (e) {
      site.error = explainError(e)
      site.status = 'error'
    }
  }

  async function run() {
    if (running) return
    running = true
    window.addEventListener('beforeunload', onUnload)
    try {
      for (let next; (next = sites.value.find(s => s.status === 'waiting'));) await prepare(next, template!)
    }
    finally {
      running = false
      window.removeEventListener('beforeunload', onUnload)
    }
  }

  function start(from: Template, urls: string[]) {
    template = structuredClone(toRaw(from))
    // Escribirlas otra vez es pedir los sitios como están ahora; lo que ya mostró la página de Plantillas sigue sirviendo
    sites.value = urls.map(url => ({ url, status: 'waiting', error: '' }))
    run()
  }
  function retry(site: BatchSite) {
    site.status = 'waiting'
    run()
  }
  const clear = () => { sites.value = [] }

  return { sites, finished, failed, working, start, retry, clear }
}
