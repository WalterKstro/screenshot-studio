<script setup lang="ts">
import type { Capture, DraftComposition } from '~~/shared/composition'
import { viewportOf, type ViewportId } from '~~/shared/frames'
import type { ListedTemplate } from '~~/shared/templates'
import { displayUrl, MAX_URLS, normalizeUrl } from '~~/shared/url'

definePageMeta({
  middleware: (to, from) => {
    // Al volver del editor se sigue con su Composición; desde cualquier otro lugar se empieza una
    useState('continuing').value = from.name === 'editor-id' && useStudio().scenes.value.length > 0
    // Sin sitio ni Imagen propia no hay nada que mostrar en las Plantillas
    if (!normalizeUrl(String([to.query.url].flat()[0] ?? '')) && !useState('ownImage').value) return navigateTo('/')
  },
})

const { startFrom, applyTemplate, resuming, url: currentUrl } = useStudio()
const continuing = ref(useState<boolean>('continuing').value)
// Con varios sitios, las Plantillas se ven con el primero
const urls = ref([useRoute().query.url].flat().map(u => normalizeUrl(String(u ?? ''))).filter(u => u !== null).slice(0, MAX_URLS))
const url = computed(() => (continuing.value ? currentUrl.value : urls.value[0] ?? ''))
const { start } = useBatch()
const ownImage = useState<Capture | null>('ownImage', () => null)
const image = url.value ? null : ownImage.value
useHead({ title: 'Elige una plantilla · Screenshot Studio' })

const { data: templates, error: listError, refresh } = await useFetch<ListedTemplate[]>('/api/templates', { key: 'templates', default: () => [] })

// Una Captura por cada tipo de pantalla que aparece, primero las que llenan más Plantillas
const viewports = computed(() => {
  const uses = new Map<ViewportId, number>()
  for (const v of templates.value.flatMap(t => t.template.scenes.map(s => viewportOf(s.frame)))) uses.set(v, (uses.get(v) ?? 0) + 1)
  return [...uses].sort((a, b) => b[1] - a[1]).map(([v]) => v)
})
const captures = ref<Partial<Record<ViewportId, Capture>>>({})
const arranged = useArrangedTemplates(templates, continuing)
const ready = computed(() => (continuing.value ? arranged.ready.value : viewports.value.filter(v => captures.value[v]).length))
const total = computed(() => (continuing.value ? arranged.total.value : image ? 0 : viewports.value.length))
const error = continuing.value ? arranged.error : ref('')
let here = true
onBeforeUnmount(() => {
  here = false
  arranged.stop()
})

/** De una en una: si el sitio falla se sabe pronto, y al elegir una Plantilla no hay otras delante. */
async function capture() {
  if (continuing.value) return arranged.capture()
  error.value = ''
  if (image) return
  for (const viewport of viewports.value) {
    if (!here) return
    if (captures.value[viewport]) continue
    try { captures.value[viewport] = await requestCapture({ url: url.value, viewport, scroll: 0, wait: 0, hidden: [] }) }
    catch (e) {
      if (here) error.value = explainError(e)
      return
    }
  }
}
onMounted(capture)

const preview = (t: ListedTemplate): DraftComposition => (continuing.value
  ? arranged.preview(t)
  : {
      ...t.template,
      scenes: t.template.scenes.map(s => ({ ...s, address: displayUrl(url.value), capture: image ?? captures.value[viewportOf(s.frame)] ?? null })),
    })

function choose(t: ListedTemplate) {
  if (continuing.value) {
    applyTemplate(t.template)
    resuming.value = true
    return navigateTo('/editor')
  }
  if (urls.value.length > 1) {
    start(t.template, urls.value)
    return navigateTo('/')
  }
  startFrom(t.template, url.value, image)
  navigateTo('/editor')
}

const heading = useTemplateRef('heading')
/** Ninguna pantalla se pudo capturar: lo más probable es que la dirección esté mal */
const wrongUrl = computed(() => !continuing.value && !!error.value && !ready.value)
function correct(site: string) {
  urls.value = [...new Set([site, ...urls.value.slice(1)])]
  forgetCaptures(site)
  // Recargar o volver a esta página usa ya la corregida
  navigateTo({ query: { url: urls.value } }, { replace: true })
  // El formulario desaparece al reintentar
  heading.value?.focus()
  capture()
}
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
      <template v-if="continuing"><span class="break-words text-ink">{{ url ? displayUrl(url) : 'Imagen propia' }}</span>. Tus imágenes se conservan y puedes deshacer el cambio.</template>
      <template v-else-if="urls.length > 1">Se usará para tus <span class="text-ink">{{ urls.length }} sitios</span>. Aquí la ves con <span class="break-words text-ink">{{ displayUrl(url) }}</span>. Después puedes cambiar cada imagen por separado.</template>
      <template v-else><span class="break-words text-ink">{{ url ? displayUrl(url) : 'Imagen propia' }}</span>. Después puedes cambiar cualquier detalle, incluso la plantilla.</template>
    </p>
    <p role="status" class="mt-1 min-h-6 text-sm text-dim">{{ !error && ready < total ? `Capturando tu sitio: ${ready} de ${total}. Ya puedes elegir.` : '' }}</p>

    <div role="alert">
      <p v-if="listError" class="mt-4 text-error">No se pudieron cargar las plantillas. <button type="button" class="button button-small ml-2 text-ink" @click="reload">Reintentar</button></p>
      <p v-else-if="error && !wrongUrl" class="mt-4 text-error">{{ error }} <button type="button" class="button button-small ml-2 text-ink" @click="capture">Reintentar</button></p>
      <p v-if="changeError" class="mt-4 text-error">{{ changeError }}</p>
    </div>
    <UrlForm v-if="wrongUrl" :initial="url" :server-error="error" action="Capturar" class="mt-4 max-w-2xl" @go="correct" />

    <TemplateList v-slot="{ template: t }" :templates="templates" :preview="preview" :failed="!!error" :disabled="wrongUrl && urls.length < 2" class="mt-8" @choose="choose">
      <button v-if="!t.included" type="button" class="text-button text-sm text-dim" :aria-label="`Borrar ${t.name}`" @click="remove(t)">Borrar</button>
      <button v-else-if="t.changed" type="button" class="text-button text-sm text-dim" :aria-label="`Restaurar ${t.name}`" @click="remove(t)">Restaurar la original</button>
    </TemplateList>

    <ConfirmDialog ref="removal" v-slot="{ subject }" title="¿Borrar esta plantilla?" action="Borrar">
      Se borrará <span class="break-words text-ink">{{ subject }}</span>. Las composiciones que hiciste con ella no cambian.
    </ConfirmDialog>
    <ConfirmDialog ref="restoring" v-slot="{ subject }" title="¿Restaurar la original?" action="Restaurar">
      <span class="text-ink">{{ subject }}</span> volverá a como venía y se perderán tus cambios. Las composiciones que hiciste con ella no cambian.
    </ConfirmDialog>
  </main>
</template>
