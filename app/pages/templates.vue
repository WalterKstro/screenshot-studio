<script setup lang="ts">
import type { Capture, DraftComposition } from '~~/shared/composition'
import { viewportOf, type ViewportId } from '~~/shared/frames'
import type { ListedTemplate } from '~~/shared/templates'
import { displayUrl, normalizeUrl } from '~~/shared/url'

definePageMeta({
  // Sin sitio ni Imagen propia no hay nada que mostrar en las Plantillas
  middleware: (to) => {
    if (!normalizeUrl(String(to.query.url ?? '')) && !useState('ownImage').value) return navigateTo('/')
  },
})

const { startFrom } = useStudio()
const url = normalizeUrl(String(useRoute().query.url ?? '')) ?? ''
const ownImage = useState<Capture | null>('ownImage', () => null)
const image = url ? null : ownImage.value
useHead({ title: 'Elige una plantilla · Screenshot Studio' })

const { data: templates, error: listError, refresh } = await useFetch<ListedTemplate[]>('/api/templates', { key: 'templates', default: () => [] })
const groups = computed(() => [
  { title: 'Tus plantillas', templates: templates.value.filter(t => !t.included) },
  { title: 'Incluidas', templates: templates.value.filter(t => t.included) },
].filter(g => g.templates.length))

// Una Captura por cada tipo de pantalla que aparece, primero las que llenan más Plantillas
const viewports = computed(() => {
  const uses = new Map<ViewportId, number>()
  for (const v of templates.value.flatMap(t => t.template.scenes.map(s => viewportOf(s.frame)))) uses.set(v, (uses.get(v) ?? 0) + 1)
  return [...uses].sort((a, b) => b[1] - a[1]).map(([v]) => v)
})
const captures = ref<Partial<Record<ViewportId, Capture>>>({})
const ready = computed(() => viewports.value.filter(v => captures.value[v]).length)
const error = ref('')
let here = true
onBeforeUnmount(() => { here = false })

/** De una en una: si el sitio falla se sabe pronto, y al elegir una Plantilla no hay otras delante. */
async function capture() {
  error.value = ''
  if (image) return
  for (const viewport of viewports.value) {
    if (!here) return
    if (captures.value[viewport]) continue
    try { captures.value[viewport] = await requestCapture({ url, viewport, scroll: 0, wait: 0 }) }
    catch (e) {
      if (here) error.value = explainError(e)
      return
    }
  }
}
onMounted(capture)

const preview = ({ template }: ListedTemplate): DraftComposition => ({
  ...template,
  scenes: template.scenes.map(s => ({ ...s, address: displayUrl(url), capture: image ?? captures.value[viewportOf(s.frame)] ?? null })),
})

function choose(t: ListedTemplate) {
  startFrom(t.template, url, image)
  navigateTo('/editor')
}

const heading = useTemplateRef('heading')
const removal = useTemplateRef('removal')
const restoring = useTemplateRef('restoring')
const changeError = ref('')
async function remove(t: ListedTemplate) {
  if (!await (t.included ? restoring : removal).value!.ask(t.name)) return
  changeError.value = ''
  try {
    await $fetch(`/api/templates/${t.id}`, { method: 'DELETE' })
    await refresh()
    // La Plantilla original puede usar una pantalla que aún no se ha capturado
    if (!error.value) capture()
  }
  catch { changeError.value = t.included ? 'No se pudo restaurar. Inténtalo de nuevo.' : 'No se pudo borrar. Inténtalo de nuevo.' }
  heading.value?.focus()
}
async function reload() {
  await refresh()
  capture()
}
</script>

<template>
  <main class="mx-auto max-w-6xl px-6 pt-8 pb-20">
    <NuxtLink to="/" class="inline-flex min-h-11 items-center font-semibold tracking-tight underline-offset-4 hover:underline">Screenshot Studio</NuxtLink>
    <h1 ref="heading" tabindex="-1" class="mt-8 text-3xl font-semibold tracking-tight outline-none">Elige una plantilla</h1>
    <p class="mt-2 text-dim">
      <span class="break-words text-ink">{{ url ? displayUrl(url) : 'Imagen propia' }}</span>. Después puedes cambiar cualquier detalle.
    </p>
    <p role="status" class="mt-1 min-h-6 text-sm text-dim">{{ !image && !error && ready < viewports.length ? `Capturando tu sitio: ${ready} de ${viewports.length}. Ya puedes elegir.` : '' }}</p>

    <div role="alert">
      <p v-if="listError" class="mt-4 text-error">No se pudieron cargar las plantillas. <button type="button" class="button button-small ml-2 text-ink" @click="reload">Reintentar</button></p>
      <p v-else-if="error" class="mt-4 text-error">{{ error }} <button type="button" class="button button-small ml-2 text-ink" @click="capture">Reintentar</button></p>
      <p v-if="changeError" class="mt-4 text-error">{{ changeError }}</p>
    </div>

    <section v-for="group in groups" :key="group.title" :aria-label="group.title" class="mt-8">
      <h2 v-if="groups.length > 1" class="mb-4 text-lg font-semibold">{{ group.title }}</h2>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-x-6 gap-y-8">
        <li v-for="t in group.templates" :key="t.id" class="min-w-0">
          <button type="button" class="group block w-full cursor-pointer rounded-md text-left disabled:cursor-default disabled:opacity-50" :disabled="!!error && !ready" @click="choose(t)">
            <CompositionThumb v-slot="{ index }" :composition="preview(t)" class="group-enabled:group-hover:border-edge">
              <span v-if="index === 0" class="grid size-full place-items-center text-xs text-dim">{{ error ? 'Sin captura' : 'Capturando…' }}</span>
            </CompositionThumb>
            <span class="mt-2.5 block truncate font-medium underline-offset-4 group-enabled:group-hover:underline">{{ t.name }}</span>
          </button>
          <button v-if="!t.included" type="button" class="text-button text-sm text-dim" :aria-label="`Borrar ${t.name}`" @click="remove(t)">Borrar</button>
          <button v-else-if="t.changed" type="button" class="text-button text-sm text-dim" :aria-label="`Restaurar ${t.name}`" @click="remove(t)">Restaurar la original</button>
        </li>
      </ul>
    </section>

    <ConfirmDialog ref="removal" v-slot="{ subject }" title="¿Borrar esta plantilla?" action="Borrar">
      Se borrará <span class="break-words text-ink">{{ subject }}</span>. Las composiciones que hiciste con ella no cambian.
    </ConfirmDialog>
    <ConfirmDialog ref="restoring" v-slot="{ subject }" title="¿Restaurar la original?" action="Restaurar">
      <span class="text-ink">{{ subject }}</span> volverá a como venía y se perderán tus cambios. Las composiciones que hiciste con ella no cambian.
    </ConfirmDialog>
  </main>
</template>
