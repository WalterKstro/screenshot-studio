import type { Capture, DraftComposition } from '~~/shared/composition'
import type { ListedTemplate } from '~~/shared/templates'

/** Cómo quedaría la Composición en curso con cada Plantilla. Captura lo que le falte a cada una. */
export function useArrangedTemplates(templates: Ref<ListedTemplate[]>, active: Ref<boolean>) {
  const { arrange, wanted } = useStudio()
  const captures = ref<Record<string, Capture>>({})
  const error = ref('')

  const arranged = computed(() => new Map(active.value ? templates.value.map(t => [t.id, arrange(t.template).scenes]) : []))
  // Cada Captura que falta, una sola vez y primero las que llenan más Plantillas
  const missing = computed(() => {
    const uses = new Map<string, { body: CaptureRequest, count: number }>()
    for (const s of [...arranged.value.values()].flat()) {
      const body = s.capture ? null : wanted(s)
      if (!body) continue
      const key = captureKey(body)
      uses.set(key, { body, count: (uses.get(key)?.count ?? 0) + 1 })
    }
    return [...uses].sort((a, b) => b[1].count - a[1].count).map(([key, { body }]) => ({ key, body }))
  })
  const total = computed(() => missing.value.length)
  const ready = computed(() => missing.value.filter(m => captures.value[m.key]).length)

  const preview = ({ id, template }: ListedTemplate): DraftComposition => ({
    size: template.size,
    background: template.background,
    scenes: arranged.value.get(id)!.map((s) => {
      const body = wanted(s)
      return { ...s, capture: s.capture ?? (body && captures.value[captureKey(body)]) ?? null }
    }),
  })

  let turn = 0
  /** De una en una, hasta que se pida parar. Si un sitio falla, no se insiste con él. */
  async function capture() {
    const mine = ++turn
    error.value = ''
    const failed = new Set<string>()
    for (const { key, body } of missing.value) {
      if (captures.value[key] || failed.has(body.url)) continue
      try {
        const done = await requestCapture(body)
        if (mine !== turn) return
        captures.value[key] = done
      }
      catch (e) {
        if (mine !== turn) return
        failed.add(body.url)
        error.value = explainError(e)
      }
    }
  }
  function stop() { turn++ }
  function forget() { captures.value = {} }

  return { preview, capture, stop, forget, error, ready, total }
}
