<script setup lang="ts">
import type { Capture, DraftComposition } from '~~/shared/composition'
import type { ListedTemplate } from '~~/shared/templates'

const emit = defineEmits<{ applied: [name: string] }>()
const { arrange, wanted, applyTemplate } = useStudio()

const dialog = useTemplateRef('dialog')
const opener = useTemplateRef('opener')
const opened = ref(false)
const templates = ref<ListedTemplate[]>([])
const loading = ref(false)
const listError = ref('')
const error = ref('')
const captures = ref<Record<string, Capture>>({})
defineExpose({ focus: () => opener.value?.focus() })

const arranged = computed(() => new Map(opened.value ? templates.value.map(t => [t.id, arrange(t.template).scenes]) : []))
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
/** De una en una, y solo mientras la ventana siga abierta. Si un sitio falla, no se insiste con él. */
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

async function list() {
  loading.value = true
  listError.value = ''
  try { templates.value = await $fetch<ListedTemplate[]>('/api/templates') }
  catch (e) { listError.value = (e as { statusCode?: number }).statusCode === 401 ? 'Tu sesión terminó. Entra en otra pestaña y reintenta.' : 'No se pudieron cargar las plantillas.' }
  finally { loading.value = false }
  if (opened.value && !listError.value) capture()
}

function open() {
  captures.value = {}
  opened.value = true
  dialog.value!.showModal()
  list()
}
function closed() {
  opened.value = false
  turn++
}

function choose(t: ListedTemplate) {
  applyTemplate(t.template)
  dialog.value!.close()
  emit('applied', t.name)
}
</script>

<template>
  <div>
    <button ref="opener" type="button" class="button button-small w-full" @click="open">Cambiar plantilla</button>

    <dialog ref="dialog" aria-labelledby="change-template-title" class="dialog h-[calc(100dvh-4rem)] max-h-none w-[min(66rem,calc(100vw-3rem))] flex-col p-0 open:flex" @close="closed">
      <header class="flex items-start justify-between gap-6 border-b border-line px-6 py-4">
        <div class="min-w-0">
          <h2 id="change-template-title" class="text-lg font-semibold">Cambiar plantilla</h2>
          <p class="mt-1 text-dim">Cambia los marcos, su posición, el fondo y el tamaño. Tus imágenes se conservan y puedes deshacerlo.</p>
          <p role="status" class="min-h-5 text-sm text-dim">{{ loading && !templates.length ? 'Cargando plantillas…' : !error && ready < missing.length ? `Capturando: ${ready} de ${missing.length}. Ya puedes elegir.` : '' }}</p>
        </div>
        <button type="button" class="button button-small" @click="dialog!.close()">Cancelar</button>
      </header>
      <div v-if="opened" class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
        <div role="alert">
          <p v-if="listError" class="mb-6 text-error">{{ listError }} <button type="button" class="button button-small ml-2 text-ink" @click="list">Reintentar</button></p>
          <p v-else-if="error" class="mb-6 text-error">{{ error }} <button type="button" class="button button-small ml-2 text-ink" @click="capture">Reintentar</button></p>
        </div>
        <TemplateList :templates="templates" :preview="preview" :failed="!!error" heading="h3" @choose="choose" />
      </div>
    </dialog>
  </div>
</template>
