<script setup lang="ts">
import { dragBy, scaleFrom, stepBy, type Guide, type Moving } from '~~/shared/centering'
import { formats, type Format } from '~~/shared/composition'
import { frameName } from '~~/shared/frames'

definePageMeta({
  // Misma página al recibir su identificador: no se vuelve a montar al guardarse por primera vez
  key: 'editor',
  middleware: async (to, from) => {
    const { id, scenes, resuming } = useStudio()
    const wanted = to.params.id as string | undefined
    if (!wanted) {
      // Sin Escenas no hay nada que editar
      if (!scenes.value.length) return navigateTo('/')
      return id.value ? navigateTo(`/editor/${id.value}`, { replace: true }) : undefined
    }
    if (wanted === id.value && (from.name === to.name || resuming.value)) return
    try { await useSaving().open(wanted) }
    catch (e) {
      const { statusCode } = e as { statusCode?: number }
      if (statusCode === 401) return navigateTo('/login')
      useState('notice').value = statusCode === 404 ? 'Esa composición ya no existe.' : 'No se pudo abrir la composición. Inténtalo de nuevo.'
      return navigateTo('/')
    }
  },
})

const { url, size, background, scenes, selected, scene, composition, ready, mainError, format, scale, exporting, exportError, arrangement, takes, session, resuming, copied, start, download, copy, removeScene } = useStudio()

const formatOptions = computed(() => (Object.entries(formats) as [Format, string][])
  .map(([value, name]) => ({ value, name, disabled: value === 'jpeg' && background.value.type === 'transparent' })))
// El navegador solo da acceso al portapapeles en localhost o con HTTPS
const canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard
/** Por qué todavía no hay imagen que descargar */
const missing = computed(() => {
  if (scenes.value.some(s => s.status === 'capturing')) return 'Podrás descargarla cuando termine la captura.'
  const failed = scenes.value.find(s => s.status === 'error')
  return failed ? `Falta la captura de ${frameName(failed.frame)}. Vuelve a capturar o cambia lo que muestra.` : ''
})
const recapture = computed(() => (mainError.value ? 'Reintentar' : 'Volver a capturar'))
const announcement = computed(() => {
  if (exporting.value) return 'Generando la imagen'
  if (copied.value) return 'Imagen copiada'
  if (scenes.value.some(s => s.status === 'capturing')) return 'Capturando'
  return ready.value ? 'Captura lista' : 'Falta una captura'
})

useHead({ title: () => (url.value ? `${new URL(url.value).hostname.replace(/^www\./, '')} · Screenshot Studio` : 'Screenshot Studio') })

const { shown, spoken, shift, rescale, hold, release, flash } = useCentering()
const { id, saving, pending, flush, schedule, saveAsNew } = useSaving()
const { begin, resume, changed, listen } = useHistory()
const route = useRoute()
let leaving = false

watch([url, size, background, scenes, format, scale], schedule, { deep: true })
watch([url, size, background, scenes, takes], changed, { deep: true })
watch(session, begin, { flush: 'post' })
// La dirección de la página pasa a ser la de la Composición guardada
watch(id, (saved) => { if (saved && !leaving && route.params.id !== saved) navigateTo(`/editor/${saved}`, { replace: true }) })

onBeforeRouteLeave(async () => {
  leaving = true
  if (await flush() || confirm('Los últimos cambios no se guardaron. ¿Salir de todos modos?')) return
  leaving = false
  return false
})
onBeforeRouteUpdate(async () => { await flush() })

// Al ocultar o cerrar la pestaña no se espera el segundo de margen
const onHide = () => { if (document.visibilityState === 'hidden') flush() }
const onUnload = (event: BeforeUnloadEvent) => { if (pending() && saving.value.message) event.preventDefault() }
let stopListening = () => {}
onMounted(() => {
  schedule()
  if (resuming.value) resume()
  else begin()
  resuming.value = false
  stopListening = listen()
  document.addEventListener('visibilitychange', onHide)
  window.addEventListener('beforeunload', onUnload)
})
onBeforeUnmount(() => {
  stopListening()
  document.removeEventListener('visibilitychange', onHide)
  window.removeEventListener('beforeunload', onUnload)
})

const stage = useTemplateRef('stage')
/** Alcance del imán, en píxeles de la pantalla: se siente igual con la ventana grande o pequeña */
const REACH = 8
/** Lo que hay que mover el mouse para que sea un arrastre y no un clic con mal pulso */
const SLACK = 3
type Drag = {
  x: number
  y: number
  unit: number
  /** Al escalar desde una esquina, dónde se agarró, en píxeles de la Composición */
  corner: { x: number, y: number } | null
  what: Moving
  from: StudioScene[]
  moving: boolean
}
let drag: Drag | null = null

function grab(event: PointerEvent) {
  const target = event.target as Element
  const corner = target.closest('[data-corner]')
  const hit = target.closest<HTMLElement>('[data-scene]')
  if ((!hit && !corner) || event.button !== 0) return
  if (hit) selected.value = Number(hit.dataset.scene)
  const { left, top, width } = stage.value!.querySelector('.composition')!.getBoundingClientRect()
  const unit = size.value.width / width
  drag = {
    x: event.clientX,
    y: event.clientY,
    unit,
    corner: corner && { x: (event.clientX - left) * unit, y: (event.clientY - top) * unit },
    what: event.shiftKey && !corner && scenes.value.length > 1 ? 'group' : selected.value,
    from: scenes.value.map(s => ({ ...s })),
    moving: false,
  }
  stage.value!.setPointerCapture(event.pointerId)
}
function move(event: PointerEvent) {
  if (!drag) return
  const by = { x: event.clientX - drag.x, y: event.clientY - drag.y }
  if (!drag.moving && Math.hypot(by.x, by.y) < SLACK) return
  drag.moving = true
  const { unit, what, from, corner } = drag
  if (corner) {
    rescale(selected.value, scaleFrom(from[selected.value]!, size.value, corner, { x: corner.x + by.x * unit, y: corner.y + by.y * unit }))
    return
  }
  const free = event.metaKey || event.ctrlKey
  shift(what, dragBy(from, what, size.value, { x: by.x * unit, y: by.y * unit }, free ? 0 : REACH * unit), from)
  hold(what)
}
function drop() {
  if (drag?.moving) release()
  drag = null
}
const removed = ref('')
function press(event: KeyboardEvent) {
  if ((event.key === 'Delete' || event.key === 'Backspace') && scenes.value.length > 1) {
    event.preventDefault()
    // Mantenerla pulsada no se lleva también la siguiente
    if (drag || event.repeat) return
    removeScene()
    removed.value = `Escena quitada. ${scenes.value.length > 1 ? `Quedan ${scenes.value.length}` : 'Queda una'}.`
    return
  }
  const step = event.shiftKey ? 20 : 2
  const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
  if (!by || drag) return
  event.preventDefault()
  shift(selected.value, stepBy(scenes.value, selected.value, size.value, { x: by[0]!, y: by[1]! }))
  flash(selected.value)
}

// Con `translate` el navegador la suavizaría entre dos píxeles y se vería gris
const guideStyle = ({ axis, at, from, to }: Guide) => {
  const u = (n: number) => `calc(var(--u) * ${n})`
  return axis === 'x'
    ? { left: `calc(${u(at)} - 0.5px)`, top: u(from), width: '1px', height: u(to - from) }
    : { left: u(from), top: `calc(${u(at)} - 0.5px)`, width: u(to - from), height: '1px' }
}
</script>

<template>
  <div class="grid min-h-dvh grid-rows-[auto_1fr] lg:h-dvh">
    <a href="#composition" class="button button-main absolute top-3 left-5 z-10 -translate-y-24 focus:translate-y-0" @click.prevent="stage?.focus()">Ir a la composición</a>
    <header class="flex flex-wrap items-start gap-x-3 gap-y-3 border-b border-line bg-panel px-5 py-3 xl:gap-x-6">
      <NuxtLink to="/" title="Ir al inicio" class="flex min-h-11 items-center font-semibold tracking-tight underline-offset-4 hover:underline">
        <svg viewBox="0 0 20 20" class="size-5 xl:hidden" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 7-6 7 6v8h-5v-5H8v5H3z" /></svg>
        <span class="max-xl:sr-only">Screenshot Studio</span>
      </NuxtLink>
      <HistoryButtons />
      <div role="status" class="flex min-h-11 min-w-20 flex-wrap items-center gap-x-2.5 text-sm" :class="saving.message ? 'text-error' : 'text-dim'">
        {{ saving.message || { idle: '', saving: 'Guardando…', saved: 'Guardado' }[saving.status as 'idle' | 'saving' | 'saved'] }}
        <button v-if="saving.status === 'error'" type="button" class="button button-small text-ink" @click="flush">Reintentar</button>
        <button v-if="saving.status === 'deleted'" type="button" class="button button-small text-ink" @click="saveAsNew">Guardar como nueva</button>
      </div>
      <div class="order-last w-full max-w-xl lg:order-none lg:w-auto lg:flex-1 lg:basis-60">
        <UrlForm :initial="url" :server-error="mainError" :action="recapture" @go="start">
          <svg viewBox="0 0 20 20" class="hidden size-5 lg:max-xl:block" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 10a6 6 0 1 1-1.800-4.300M16.500 3v3.500H13" /></svg>
          <span class="lg:max-xl:sr-only">{{ recapture }}</span>
        </UrlForm>
      </div>
      <div class="ml-auto">
        <div class="flex flex-wrap items-center justify-end gap-1.5 xl:gap-2.5">
          <ChoiceField v-model="format" label="Formato" hide-label :options="formatOptions" />
          <ChoiceField v-model="scale" label="Resolución" hide-label :options="[{ value: 1, name: '1x' }, { value: 2, name: '2x' }]" />
          <button v-if="canCopy" type="button" class="button xl:min-w-28" :disabled="!ready || !!exporting" :title="missing || 'Copia la imagen en PNG'" aria-describedby="export-size" @click="copy">{{ exporting === 'copy' ? 'Copiando…' : copied ? 'Copiada' : 'Copiar' }}</button>
          <button type="button" class="button button-main xl:min-w-32" :disabled="!ready || !!exporting" :title="missing" aria-describedby="export-size" @click="download">{{ exporting === 'download' ? 'Generando…' : 'Descargar' }}</button>
        </div>
        <p role="alert" class="text-right text-error" :class="{ 'mt-2': exportError }">{{ exportError }}</p>
      </div>
    </header>

    <div class="grid min-h-0 lg:grid-cols-[17.5rem_1fr_17.5rem]">
      <aside class="border-line bg-panel p-5 max-lg:order-2 max-lg:border-t lg:overflow-y-auto lg:border-r" aria-label="Escena seleccionada"><ScenePanel /></aside>

      <main class="flex min-h-0 min-w-0 flex-col p-5 max-lg:order-1 lg:p-8">
        <h1 class="sr-only">Editor</h1>
        <p role="status" class="sr-only">{{ announcement }}</p>
        <p role="status" class="sr-only">{{ spoken }}</p>
        <p role="status" class="sr-only">{{ removed }}</p>
        <div
          id="composition" ref="stage" class="stage grid h-[60vw] place-items-center lg:h-auto lg:flex-1" tabindex="0" role="group" aria-label="Composición. Mueve la escena seleccionada con las flechas y quítala con Suprimir."
          :style="{ '--u': `min(100cqw / ${size.width}, 100cqh / ${size.height})` }"
          @pointerdown="grab" @pointermove="move" @pointerup="drop" @pointercancel="drop" @keydown="press"
        >
          <CompositionView :composition="composition" :factor="2" class="composition" :class="{ checker: background.type === 'transparent' }">
            <template #default="{ index, place }">
              <img v-if="scenes[index]?.before" :src="`/api/captures/${scenes[index].before.id}`" alt="" draggable="false" class="absolute max-w-none object-cover object-top opacity-40" :style="place">
              <div class="absolute inset-0 grid place-items-center" :class="{ waiting: scenes[index]?.status === 'capturing' }">
                <p class="pending rounded-full bg-panel px-6 py-1 text-center">{{ scenes[index]?.status === 'capturing' ? 'Capturando…' : 'Sin captura' }}</p>
              </div>
            </template>
          </CompositionView>
          <!-- Fuera de CompositionView, que también dibuja la Exportación -->
          <div class="guides" aria-hidden="true">
            <SceneOutline class="selection" />
            <div v-for="g in shown" :key="g.axis" class="guide" :style="guideStyle(g)" />
          </div>
        </div>
        <p class="mt-4 text-center text-sm text-dim">Arrastra para mover, o desde una esquina para escalar{{ scenes.length > 1 ? '. Con Mayús se mueven todas juntas' : '' }}. Con Cmd o Ctrl no se pega al centro.</p>
        <p id="export-size" class="text-center text-sm text-dim tabular-nums">{{ missing || (exporting && scale === 2 ? 'En 2x tarda unos segundos.' : `Se descarga a ${size.width * scale} × ${size.height * scale} px.`) }}</p>
      </main>

      <aside class="border-line bg-panel p-5 max-lg:order-3 max-lg:border-t lg:overflow-y-auto lg:border-l" aria-label="Plantilla, fondo y tamaño">
        <TemplatePanel />
        <BackgroundPanel :key="arrangement" class="mt-7" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
/* Sin esto, arrastrar con Mayús selecciona las imágenes como si fueran texto */
.stage { container-type: size; overflow: clip; overflow-clip-margin: 1.25rem; user-select: none; -webkit-user-select: none; }
/* La imagen se ve limpia mientras no se esté editando */
.selection { visibility: hidden; }
.stage:is(:hover, :active, :focus-visible) .selection { visibility: visible; }
@media (hover: none) { .selection { visibility: visible; } }
.composition, .guides { grid-area: 1 / 1; }
.guides { position: relative; width: calc(var(--u) * v-bind('size.width')); height: calc(var(--u) * v-bind('size.height')); pointer-events: none; }
/* Blanca con borde oscuro: se distingue sobre cualquier Fondo sin meter color en la interfaz */
.guide { position: absolute; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.6); }
.stage :deep([data-scene]) { cursor: grab; touch-action: none; }
.stage:active :deep([data-scene]) { cursor: grabbing; }
/* La Escena se dibuja al doble y se reduce: el texto se compensa */
.pending { font-size: 2rem; }
.waiting p { animation: waiting 1.6s ease-in-out infinite alternate; }
@keyframes waiting { to { opacity: 0.55; } }
@media (prefers-reduced-motion: reduce) { .waiting p { animation: none; } }
</style>
