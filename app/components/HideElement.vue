<script setup lang="ts">
import { MAX_HIDDEN } from '~~/shared/composition'
import { viewportOf, viewports } from '~~/shared/frames'

// Ocultar partes del sitio señalándolas en su Captura
const { scene, hideAt, keepHidden } = useStudio()
const dialog = useTemplateRef('dialog')
const surface = useTemplateRef('surface')
const opened = ref(false)
const busy = ref('')
const error = ref('')
const done = ref('')
/** Lo que se señala, en píxeles CSS del sitio */
const point = ref({ x: 0, y: 0 })
const screen = computed(() => viewports[scene.value ? viewportOf(scene.value.frame) : 'desktop'])
const hidden = computed(() => scene.value?.hidden ?? [])
const names = computed(() => hidden.value.map((h, i) => h.name || `Elemento ${i + 1}`))
const full = computed(() => hidden.value.length >= MAX_HIDDEN)

function open() {
  error.value = ''
  done.value = ''
  point.value = { x: screen.value.width / 2, y: screen.value.height / 2 }
  opened.value = true
  dialog.value!.showModal()
  nextTick(() => surface.value?.focus())
}

async function attempt(action: () => Promise<unknown>, doing: string, after: string) {
  if (busy.value) return
  busy.value = doing
  error.value = ''
  done.value = ''
  try {
    await action()
    done.value = after
  }
  catch (e) { error.value = (e as Error).message }
  finally { busy.value = '' }
}

function hide() {
  if (!full.value) attempt(() => hideAt(scene.value!, point.value), 'Capturando sin eso…', 'Se ocultó. Puedes señalar algo más.')
}
async function show(index: number) {
  const name = names.value[index]
  await attempt(() => keepHidden(scene.value!, hidden.value.filter((_, i) => i !== index)), 'Capturando otra vez con eso…', `Se vuelve a ver «${name}».`)
  // El botón que se pulsó pudo desaparecer con su elemento
  if (!dialog.value?.contains(document.activeElement) || document.activeElement === dialog.value) surface.value?.focus()
}
function undo(event?: KeyboardEvent) {
  event?.preventDefault()
  if (hidden.value.length) show(hidden.value.length - 1)
}

function click(event: MouseEvent) {
  const box = surface.value!.getBoundingClientRect()
  const { width, height } = screen.value
  point.value = {
    x: Math.min(width - 1, Math.max(0, (event.clientX - box.left) / box.width * width)),
    y: Math.min(height - 1, Math.max(0, (event.clientY - box.top) / box.height * height)),
  }
  hide()
}
function key(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    return hide()
  }
  const step = event.shiftKey ? 80 : 20
  const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
  if (!by) return
  event.preventDefault()
  const { width, height } = screen.value
  point.value = { x: Math.min(width - 1, Math.max(0, point.value.x + by[0]!)), y: Math.min(height - 1, Math.max(0, point.value.y + by[1]!)) }
}
</script>

<template>
  <div v-if="scene" class="space-y-2">
    <button type="button" class="button button-small w-full" :disabled="!scene.capture" @click="open">Ocultar algo del sitio</button>
    <p v-if="hidden.length" class="text-sm text-dim">{{ hidden.length === 1 ? '1 elemento oculto' : `${hidden.length} elementos ocultos` }}</p>

    <dialog
      ref="dialog" aria-labelledby="hide-title" class="dialog w-[min(80rem,calc(100vw-3rem))]" @close="opened = false"
      @keydown.meta.z.exact="undo" @keydown.ctrl.z.exact="undo"
    >
      <header class="flex items-start justify-between gap-6">
        <div>
          <h2 id="hide-title" class="text-lg font-semibold">Ocultar algo del sitio</h2>
          <p id="hide-help" class="mt-1 text-dim">Haz clic sobre lo que estorba y el sitio se captura otra vez sin eso. Con el teclado: flechas para señalar y Entrar para ocultar.</p>
        </div>
        <button type="button" class="button button-small" @click="dialog!.close()">Listo</button>
      </header>
      <p role="status" class="mt-2 min-h-5 text-sm text-dim">{{ busy || (full ? `Ya ocultaste ${MAX_HIDDEN} cosas, que es el máximo.` : done) }}</p>
      <p role="alert" class="text-error" :class="{ 'mb-2': error }">{{ error }}</p>
      <div v-if="opened && scene.capture" class="mt-2 grid grid-cols-[1fr_15rem] gap-6">
        <div
          ref="surface" tabindex="0" role="application" aria-label="Captura del sitio" aria-describedby="hide-help"
          class="group relative mx-auto self-start overflow-hidden rounded-md border border-line transition-opacity"
          :class="busy ? 'cursor-progress opacity-50' : 'cursor-crosshair'"
          :style="{ aspectRatio: `${screen.width} / ${screen.height}`, width: `min(100%, (100dvh - 16rem) * ${screen.width / screen.height})` }"
          @click="click" @keydown="key"
        >
          <img :src="`/api/captures/${scene.capture.id}`" alt="" draggable="false" class="size-full">
          <span
            aria-hidden="true" class="pointer-events-none absolute hidden size-6 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgb(0_0_0/0.7)] group-focus-visible:block"
            :style="{ left: `${point.x / screen.width * 100}%`, top: `${point.y / screen.height * 100}%` }"
          />
        </div>
        <section aria-labelledby="hidden-title" class="flex max-h-[calc(100dvh-16rem)] min-h-0 flex-col">
          <div class="flex min-h-9 items-center justify-between gap-3">
            <h3 id="hidden-title" class="font-semibold">Ocultos</h3>
            <button v-if="hidden.length" type="button" class="button button-small" :disabled="!!busy" title="Vuelve a mostrar el último (Cmd o Ctrl + Z)" @click="undo()">Deshacer</button>
          </div>
          <p v-if="!hidden.length" class="mt-2 text-sm text-dim">Lo que ocultes aparecerá aquí.</p>
          <!-- El nombre es texto del sitio: nunca se interpreta -->
          <ul v-else class="mt-2 min-h-0 divide-y divide-line overflow-y-auto overscroll-contain">
            <li v-for="(name, i) in names" :key="hidden[i]!.selector" class="flex items-center gap-3 py-2 text-sm">
              <span class="min-w-0 flex-1 truncate" :title="name">{{ name }}</span>
              <button type="button" class="text-button shrink-0 text-dim" :disabled="!!busy" :aria-label="`Mostrar ${name}`" @click="show(i)">Mostrar</button>
            </li>
          </ul>
        </section>
      </div>
    </dialog>
  </div>
</template>
