<script setup lang="ts">
import type { ListedTemplate } from '~~/shared/templates'

const emit = defineEmits<{ applied: [name: string] }>()
const { applyTemplate } = useStudio()

const dialog = useTemplateRef('dialog')
const opened = ref(false)
const templates = ref<ListedTemplate[]>([])
const loading = ref(false)
const listError = ref('')

const { preview, capture, stop, forget, error, ready, total } = useArrangedTemplates(templates, opened)

async function list() {
  loading.value = true
  listError.value = ''
  try { templates.value = await $fetch<ListedTemplate[]>('/api/templates') }
  catch (e) { listError.value = (e as { statusCode?: number }).statusCode === 401 ? 'Tu sesión terminó. Entra en otra pestaña y reintenta.' : 'No se pudieron cargar las plantillas.' }
  finally { loading.value = false }
  if (opened.value && !listError.value) capture()
}

function open() {
  forget()
  opened.value = true
  dialog.value!.showModal()
  list()
}
function closed() {
  opened.value = false
  stop()
}

function choose(t: ListedTemplate) {
  applyTemplate(t.template)
  dialog.value!.close()
  emit('applied', t.name)
}
</script>

<template>
  <div>
    <button type="button" class="button button-small w-full" @click="open">Cambiar plantilla</button>

    <dialog ref="dialog" aria-labelledby="change-template-title" class="dialog h-[calc(100dvh-4rem)] max-h-none w-[min(66rem,calc(100vw-3rem))] flex-col p-0 open:flex" @close="closed">
      <header class="flex items-start justify-between gap-6 border-b border-line px-6 py-4">
        <div class="min-w-0">
          <h2 id="change-template-title" class="text-lg font-semibold">Cambiar plantilla</h2>
          <p class="mt-1 text-dim">Cambia los marcos, su posición, el fondo y el tamaño. Tus imágenes se conservan y puedes deshacerlo.</p>
          <p role="status" class="min-h-5 text-sm text-dim">{{ loading && !templates.length ? 'Cargando plantillas…' : !error && ready < total ? `Capturando: ${ready} de ${total}. Ya puedes elegir.` : '' }}</p>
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
