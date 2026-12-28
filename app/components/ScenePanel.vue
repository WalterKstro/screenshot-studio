<script setup lang="ts">
import type { Axis } from '~~/shared/centering'
import { angles, defaultFrame, SCALE_LIMITS, type Capture } from '~~/shared/composition'
import { deviceIds, devices, frameName, type DeviceId, type Frame } from '~~/shared/frames'

const { scenes, selected, scene, size, MAX_SCENES, addScene, removeScene, bringToFront, load, setFrame, setOwnUrl, setSource, realisticFrames, url } = useStudio()
const { isCentered, center, flash, rescale } = useCentering()
const centerOptions: { axis: Axis, name: string, label: string }[] = [
  { axis: 'x', name: 'Horizontal', label: 'Centrar horizontal' },
  { axis: 'y', name: 'Vertical', label: 'Centrar vertical' },
]

const frameOptions = [
  { id: 'none', name: 'Ninguno' },
  { id: 'browser', name: 'Navegador' },
  ...deviceIds.map(id => ({ id, name: devices[id].short })),
]
const frameId = (frame: Frame) => (frame.type === 'device' ? frame.device : frame.type)

function pickFrame(id: string) {
  const s = scene.value!
  const style = s.frame.type === 'device' ? s.frame.style : realisticFrames ? 'realistic' : 'generic'
  setFrame(s, id === 'none' || id === 'browser' ? defaultFrame(id) : { type: 'device', device: id as DeviceId, style })
}

// Se queda como se dejó, también la próxima vez
const FINE = 'ajuste-fino'
const fineOpen = ref(localStorage.getItem(FINE) === 'abierto')
function keepFine(event: Event) {
  fineOpen.value = (event.target as HTMLDetailsElement).open
  localStorage.setItem(FINE, fineOpen.value ? 'abierto' : 'cerrado')
}

const percent = computed({ get: () => Math.round(scene.value!.scale * 100), set: v => rescale(selected.value, { scale: v / 100 }) })
const sameAngle = (a: typeof angles[number]) => JSON.stringify(a.rotate) === JSON.stringify(scene.value!.rotate)

// Lo elegido en «Contenido» puede ir por delante de la Escena mientras falta la dirección o el archivo
const picked = ref<StudioScene['source'] | null>(null)
const ownUrl = ref('')
const invalid = ref(false)
watch(() => [scene.value?.id, scene.value?.source, scene.value?.ownUrl], () => {
  picked.value = null
  ownUrl.value = scene.value?.ownUrl ?? ''
  invalid.value = false
}, { immediate: true })

const source = computed({
  get: () => picked.value ?? scene.value!.source,
  set: (next: StudioScene['source']) => {
    const s = scene.value!
    picked.value = next
    if (next === s.source || (next === 'own' && !s.ownUrl) || (next === 'upload' && !s.upload)) return
    setSource(s, next)
  },
})

function submitUrl() { invalid.value = !setOwnUrl(scene.value!, ownUrl.value) }
function uploaded(capture: Capture) {
  const s = scene.value!
  s.upload = capture
  setSource(s, 'upload')
}
</script>

<template>
  <div v-if="scene" class="space-y-7">
    <section aria-labelledby="scenes-title">
      <h2 id="scenes-title" class="mb-2.5 font-semibold">Escenas</h2>
      <div class="grid gap-1.5">
        <button
          v-for="(s, i) in scenes" :key="s.id" type="button" :aria-pressed="i === selected"
          class="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md border border-transparent px-2.5 text-left text-dim hover:text-ink aria-pressed:border-edge aria-pressed:bg-line aria-pressed:text-ink"
          @click="selected = i"
        >
          <FrameIcon :name="frameId(s.frame)" class="shrink-0" />
          <span class="truncate">{{ frameName(s.frame) }}</span>
          <span v-if="s.status !== 'ready'" class="ml-auto shrink-0 text-sm" :class="s.status === 'error' ? 'text-error' : 'text-dim'">{{ s.status === 'error' ? 'Falló' : 'Capturando…' }}</span>
        </button>
      </div>
      <div class="mt-2 flex gap-2">
        <button type="button" class="button button-small flex-1" :disabled="scenes.length >= MAX_SCENES" @click="addScene()">Agregar dispositivo</button>
        <button v-if="scenes.length > 1" type="button" class="button button-small" @click="removeScene">Quitar</button>
      </div>
      <button
        v-if="scenes.length > 1" type="button" class="button button-small button-state mt-2 w-full" :aria-pressed="isCentered('group', ['x', 'y'])"
        title="Centra todas las escenas juntas, sin cambiar la distancia entre ellas" @click="center('group', ['x', 'y'])"
      >Centrar conjunto</button>
    </section>

    <section aria-labelledby="source-title" class="space-y-3">
      <h2 id="source-title" class="mb-2.5 font-semibold">Sitio o imagen</h2>
      <ChoiceField
        v-model="source" label="Qué se muestra en esta escena" hide-label
        :options="[{ value: 'main', name: 'Principal', disabled: !url }, { value: 'own', name: 'Otro sitio' }, { value: 'upload', name: 'Imagen' }]"
      />
      <form v-if="source === 'own'" novalidate @submit.prevent="submitUrl">
        <label for="own-url" class="mb-1.5 block text-sm text-dim">Dirección de esta escena</label>
        <div class="flex gap-2">
          <input id="own-url" v-model="ownUrl" type="text" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ejemplo.com" class="number h-9 w-full min-w-0 px-2.5" :aria-invalid="invalid" aria-describedby="own-url-error" @input="invalid = false">
          <button type="submit" class="button button-small">Capturar</button>
        </div>
        <p id="own-url-error" role="alert" class="text-sm text-error" :class="{ 'mt-1.5': invalid }">{{ invalid ? 'Esa dirección no es válida. Escribe algo como ejemplo.com' : '' }}</p>
      </form>
      <UploadButton v-if="source === 'upload'" :label="scene.upload ? 'Cambiar imagen' : 'Elegir imagen'" @uploaded="uploaded" />
      <template v-if="source === scene.source && source !== 'upload'">
        <p v-if="scene.source === 'own' && scene.error" role="alert" class="text-sm text-error">{{ scene.error }}</p>
        <div class="grid grid-cols-2 gap-3 text-sm">
          <label class="text-dim">Bajar
            <span class="mt-1.5 flex items-center gap-1.5"><input v-model.lazy.number="scene.scroll" type="number" min="0" max="50000" step="100" class="number h-9 w-full min-w-0 px-2.5" @change="scene.scroll = Math.min(50000, Math.max(0, Math.round(Number(scene.scroll) || 0))); load(scene)">px</span>
          </label>
          <label class="text-dim">Esperar
            <span class="mt-1.5 flex items-center gap-1.5"><input v-model.lazy.number="scene.wait" type="number" min="0" max="15" step="1" class="number h-9 w-full min-w-0 px-2.5" @change="scene.wait = Math.min(15, Math.max(0, Number(scene.wait) || 0)); load(scene)">s</span>
          </label>
        </div>
        <p class="text-sm text-dim">Para capturar otra parte de la página, o darle más tiempo a cargar.</p>
        <p v-if="scene.capture?.incomplete" role="status" class="text-sm">Al sitio le faltaban imágenes por cargar. Si se nota, aumenta la espera o vuelve a capturar.</p>
        <HideElement />
      </template>
    </section>

    <section aria-labelledby="frame-title" class="space-y-3.5">
      <fieldset>
        <legend id="frame-title" class="mb-2.5 font-semibold">Marco</legend>
        <div class="grid grid-cols-3 gap-1.5">
          <label
            v-for="option in frameOptions" :key="option.id"
            class="relative grid cursor-pointer justify-items-center gap-1 rounded-md border border-line py-2.5 text-sm text-dim transition-colors hover:border-edge hover:text-ink has-checked:border-ink has-checked:bg-line has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <input type="radio" name="frame" class="sr-only" :value="option.id" :checked="frameId(scene.frame) === option.id" @change="pickFrame(option.id)">
            <FrameIcon :name="option.id" />
            {{ option.name }}
          </label>
        </div>
      </fieldset>
      <ChoiceField
        v-if="scene.frame.type === 'device' && realisticFrames" v-model="scene.frame.style" label="Estilo"
        :options="[{ value: 'realistic', name: 'Realista' }, { value: 'generic', name: 'Genérico' }]"
      />
      <template v-if="scene.frame.type === 'browser'">
        <ChoiceField v-model="scene.frame.theme" label="Tema" :options="[{ value: 'light', name: 'Claro' }, { value: 'dark', name: 'Oscuro' }]" />
        <label class="flex min-h-8 cursor-pointer items-center gap-2.5 text-sm"><input v-model="scene.frame.showUrl" type="checkbox" class="size-4">Mostrar la dirección</label>
      </template>
      <RangeField v-if="scene.frame.type !== 'device'" v-model="scene.frame.radius" label="Esquinas" :min="0" :max="60" unit="px" />
    </section>

    <section aria-labelledby="angle-title" class="space-y-3">
      <h2 id="angle-title" class="mb-2.5 font-semibold">Ángulo</h2>
      <div class="grid grid-cols-4 gap-1.5">
        <button
          v-for="angle in angles" :key="angle.name" type="button" :aria-pressed="sameAngle(angle)" :aria-label="angle.name" :title="angle.name"
          class="grid h-14 cursor-pointer place-items-center rounded-md border border-line text-dim transition-colors hover:border-edge hover:text-ink aria-pressed:border-ink aria-pressed:bg-line aria-pressed:text-ink"
          @click="scene.rotate = { ...angle.rotate }"
        >
          <span class="h-6 w-9 rounded-sm border-2 border-current" :style="{ transform: `perspective(70px) rotateX(${angle.rotate.x}deg) rotateY(${angle.rotate.y * 1.6}deg) rotateZ(${angle.rotate.z}deg)` }" />
        </button>
      </div>
    </section>

    <section aria-labelledby="place-title" class="space-y-3">
      <h2 id="place-title" class="mb-2.5 font-semibold">Escala y posición</h2>
      <RangeField v-model="percent" label="Escala" :min="SCALE_LIMITS.min * 100" :max="SCALE_LIMITS.max * 100" unit="%" />
      <div role="group" aria-labelledby="center-title">
        <p id="center-title" class="mb-1.5 text-sm text-dim">Centrar</p>
        <div class="grid grid-cols-2 gap-1.5">
          <button
            v-for="option in centerOptions" :key="option.axis" type="button" class="button button-small button-state gap-2" :aria-label="option.label"
            :aria-pressed="isCentered(selected, [option.axis])" @click="center(selected, [option.axis])"
          >
            <svg viewBox="0 0 16 16" class="size-4 shrink-0" :class="{ 'rotate-90': option.axis === 'y' }" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 1v3M8 12v3" /><rect x="2" y="4.5" width="12" height="7" rx="1" /></svg>
            {{ option.name }}
          </button>
        </div>
      </div>
      <RangeField v-model="scene.shadow" label="Sombra" :min="0" :max="100" unit="%" />
      <button v-if="selected < scenes.length - 1" type="button" class="button button-small w-full" @click="bringToFront">Traer al frente</button>
    </section>

    <details :open="fineOpen" @toggle="keepFine">
      <summary class="min-h-8 cursor-pointer font-semibold marker:text-dim">Ajuste fino</summary>
      <div class="mt-2 space-y-3">
        <RangeField v-model="scene.rotate.z" label="Girar" :min="-180" :max="180" unit="°" />
        <RangeField v-model="scene.rotate.y" label="Inclinar a los lados" :min="-60" :max="60" unit="°" />
        <RangeField v-model="scene.rotate.x" label="Inclinar adelante o atrás" :min="-60" :max="60" unit="°" />
        <RangeField v-model="scene.x" label="Horizontal" :min="0" :max="size.width" unit="px" @update:model-value="flash(selected)" />
        <RangeField v-model="scene.y" label="Vertical" :min="0" :max="size.height" unit="px" @update:model-value="flash(selected)" />
      </div>
    </details>
  </div>
</template>
