<script setup lang="ts">
import { MAX_HIDDEN } from '~~/shared/composition'
import { viewportOf, viewports } from '~~/shared/frames'

// Ocultar partes del sitio señalándolas en su Captura
const { scene, hideAt, showHidden } = useStudio()
const dialog = useTemplateRef('dialog')
const surface = useTemplateRef('surface')
const opened = ref(false)
const busy = ref(false)
const error = ref('')
const done = ref('')
/** Lo que se señala, en píxeles CSS del sitio */
const point = ref({ x: 0, y: 0 })
const screen = computed(() => viewports[scene.value ? viewportOf(scene.value.frame) : 'desktop'])
const full = computed(() => (scene.value?.hidden.length ?? 0) >= MAX_HIDDEN)

function open() {
  error.value = ''
  done.value = ''
  point.value = { x: screen.value.width / 2, y: screen.value.height / 2 }
  opened.value = true
  dialog.value!.showModal()
  nextTick(() => surface.value?.focus())
}

async function hide() {
  if (busy.value || full.value) return
  busy.value = true
  error.value = ''
  done.value = ''
  try {
    await hideAt(scene.value!, point.value)
    done.value = 'Se ocultó. Puedes señalar algo más.'
  }
  catch (e) { error.value = (e as Error).message }
  finally { busy.value = false }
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
    <button v-if="scene.hidden.length" type="button" class="button button-small w-full" @click="showHidden(scene)">Mostrar lo oculto ({{ scene.hidden.length }})</button>

    <dialog ref="dialog" aria-labelledby="hide-title" class="dialog w-[min(66rem,calc(100vw-3rem))]" @close="opened = false">
      <header class="flex items-start justify-between gap-6">
        <div>
          <h2 id="hide-title" class="text-lg font-semibold">Ocultar algo del sitio</h2>
          <p id="hide-help" class="mt-1 text-dim">Haz clic sobre lo que estorba y el sitio se captura otra vez sin eso. Con el teclado: flechas para señalar y Entrar para ocultar.</p>
        </div>
        <button type="button" class="button button-small" @click="dialog!.close()">Listo</button>
      </header>
      <p role="status" class="mt-2 min-h-5 text-sm text-dim">{{ busy ? 'Capturando sin eso…' : full ? `Ya ocultaste ${MAX_HIDDEN} cosas, que es el máximo.` : done }}</p>
      <p role="alert" class="text-error" :class="{ 'mb-2': error }">{{ error }}</p>
      <div
        v-if="opened && scene.capture" ref="surface" tabindex="0" role="application" aria-label="Captura del sitio" aria-describedby="hide-help"
        class="group relative mx-auto mt-2 max-w-full overflow-hidden rounded-md border border-line transition-opacity"
        :class="busy ? 'cursor-progress opacity-50' : 'cursor-crosshair'"
        :style="{ aspectRatio: `${screen.width} / ${screen.height}`, height: `min(calc(100dvh - 16rem), 60rem * ${screen.height / screen.width})` }"
        @click="click" @keydown="key"
      >
        <img :src="`/api/captures/${scene.capture.id}`" alt="" draggable="false" class="size-full">
        <span
          aria-hidden="true" class="pointer-events-none absolute hidden size-6 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgb(0_0_0/0.7)] group-focus-visible:block"
          :style="{ left: `${point.x / screen.width * 100}%`, top: `${point.y / screen.height * 100}%` }"
        />
      </div>
    </dialog>
  </div>
</template>
