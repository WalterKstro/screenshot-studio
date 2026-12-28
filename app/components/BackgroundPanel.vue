<script setup lang="ts">
import { backgroundStyle, gradients, keepBackground, newGradient, patterns, REACH_LIMITS, reshapeGradient, SIZE_LIMITS, sizes, solids, type Gradient, type GradientShape, type Pattern } from '~~/shared/composition'

const { background, keptBackgrounds: kept, size, palette, setBackground, setSize } = useStudio()

const types = [
  { value: 'solid', name: 'Color' },
  { value: 'gradient', name: 'Degradado' },
  { value: 'texture', name: 'Textura' },
  { value: 'image', name: 'Imagen' },
  { value: 'transparent', name: 'Transparente' },
] as const

const choosingImage = ref(false)
const type = computed({
  get: () => (choosingImage.value ? 'image' : background.value.type),
  set: (next) => {
    const now = background.value
    keepBackground(kept.value, now)
    choosingImage.value = next === 'image' && !kept.value.image
    if (choosingImage.value) return
    const color = now.type === 'solid' || now.type === 'texture' ? now.color : now.type === 'gradient' ? now.from : solids[0]!
    setBackground(kept.value[next] ?? {
      solid: { type: 'solid', color } as const,
      gradient: newGradient('linear', ...gradients[0]!),
      texture: { type: 'texture', pattern: 'dots', color } as const,
      transparent: { type: 'transparent' } as const,
      image: now,
    }[next])
  },
})

const shape = computed({
  get: () => (background.value.type === 'gradient' ? background.value.shape : 'linear'),
  set: (next: GradientShape) => {
    const now = background.value
    if (now.type !== 'gradient') return
    keepBackground(kept.value, now)
    setBackground(reshapeGradient(now, next, kept.value))
  },
})
function invert(b: Gradient) { [b.from, b.to] = [b.to, b.from] }

const u = (n: number) => `${n * 0.5}px`
const patternList = Object.entries(patterns) as [Pattern, string][]

const custom = ref(!sizes.some(s => s.width === size.value.width && s.height === size.value.height))
const sizeName = computed({
  get: () => (custom.value ? 'custom' : sizes.find(s => s.width === size.value.width && s.height === size.value.height)?.name ?? 'custom'),
  set: (name) => {
    custom.value = name === 'custom'
    const preset = sizes.find(s => s.name === name)
    if (preset) setSize({ width: preset.width, height: preset.height })
  },
})
const sizeOptions = [
  ...sizes.map(({ name, width, height }) => ({ value: name, name, title: `${width} × ${height} px` })),
  { value: 'custom', name: 'Otro', title: 'Elige ancho y alto' },
]
function setSide(side: 'width' | 'height', event: Event) {
  const input = event.target as HTMLInputElement
  const n = Math.round(input.valueAsNumber)
  if (Number.isFinite(n)) setSize({ ...size.value, [side]: Math.min(SIZE_LIMITS.max, Math.max(SIZE_LIMITS.min, n)) })
  input.value = String(size.value[side])
}
</script>

<template>
  <div class="space-y-7">
    <section aria-labelledby="background-title" class="space-y-4">
      <h2 id="background-title" class="mb-2.5 font-semibold">Fondo</h2>
      <fieldset>
        <legend class="sr-only">Tipo de fondo</legend>
        <div class="flex flex-wrap gap-1.5">
          <label
            v-for="option in types" :key="option.value"
            class="relative flex min-h-9 cursor-pointer items-center rounded-md border border-line px-2.5 text-sm text-dim transition-colors hover:border-edge hover:text-ink has-checked:border-ink has-checked:bg-line has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          ><input v-model="type" type="radio" name="background-type" :value="option.value" class="sr-only">{{ option.name }}</label>
        </div>
      </fieldset>

      <UploadButton v-if="type === 'image'" :label="background.type === 'image' ? 'Cambiar imagen de fondo' : 'Elegir imagen de fondo'" @uploaded="(c) => { choosingImage = false; setBackground({ type: 'image', id: c.id }) }" />
      <p v-else-if="background.type === 'transparent'" class="text-sm text-dim">La cuadrícula solo se ve aquí. Descarga en PNG o WebP para conservar la transparencia.</p>

      <template v-else-if="background.type === 'solid' || background.type === 'texture'">
        <div v-if="background.type === 'texture'" class="grid grid-cols-5 gap-1.5">
          <button
            v-for="[id, name] in patternList" :key="id" type="button" :aria-pressed="background.pattern === id" :aria-label="name" :title="name"
            class="swatch aspect-square" :style="backgroundStyle({ type: 'texture', pattern: id, color: background.color }, u)" @click="background.pattern = id"
          />
        </div>
        <ColorField v-model="background.color" label="Color" />
        <div class="grid grid-cols-8 gap-1.5">
          <button v-for="color in solids" :key="color" type="button" class="swatch aspect-square" :style="{ background: color }" :aria-label="`Usar ${color}`" :aria-pressed="background.color === color" @click="background.color = color" />
        </div>
      </template>

      <template v-else-if="background.type === 'gradient'">
        <ChoiceField v-model="shape" label="Forma del degradado" hide-label :options="[{ value: 'linear', name: 'Lineal' }, { value: 'radial', name: 'Radial' }]" />
        <div class="grid grid-cols-2 gap-3">
          <ColorField v-model="background.from" label="Desde" />
          <ColorField v-model="background.to" label="Hasta" />
        </div>
        <button type="button" class="button button-small w-full" @click="invert(background)">Invertir colores</button>
        <RangeField v-if="background.shape === 'linear'" v-model="background.angle" label="Dirección" :min="0" :max="360" unit="°" />
        <template v-else>
          <RangeField v-model="background.focusX" label="Foco horizontal" :min="0" :max="100" unit="%" />
          <RangeField v-model="background.focusY" label="Foco vertical" :min="0" :max="100" unit="%" />
          <RangeField v-model="background.reach" label="Alcance" :min="REACH_LIMITS.min" :max="REACH_LIMITS.max" unit="%" />
        </template>
        <div class="grid grid-cols-8 gap-1.5">
          <button
            v-for="[from, to] in gradients" :key="from" type="button" class="swatch aspect-square" :style="backgroundStyle(newGradient(background.shape, from, to), u)"
            :aria-label="`Degradado de ${from} a ${to}`" :aria-pressed="background.from === from && background.to === to" @click="background.from = from; background.to = to"
          />
        </div>
      </template>

      <div v-if="palette.length && type !== 'image' && background.type !== 'transparent' && background.type !== 'image'">
        <h3 class="mb-1.5 text-sm text-dim">{{ background.type === 'gradient' ? 'Colores de tu sitio (cambian “Desde”)' : 'Colores de tu sitio' }}</h3>
        <div class="grid grid-cols-8 gap-1.5">
          <button
            v-for="color in palette" :key="color" type="button" class="swatch aspect-square" :style="{ background: color }" :aria-label="`Usar ${color}`"
            :aria-pressed="(background.type === 'gradient' ? background.from : background.color) === color"
            @click="background.type === 'gradient' ? background.from = color : background.color = color"
          />
        </div>
      </div>
    </section>

    <section aria-labelledby="size-title" class="space-y-3.5">
      <h2 id="size-title" class="mb-2.5 font-semibold">Tamaño de la imagen</h2>
      <fieldset>
        <legend class="sr-only">Proporción</legend>
        <div class="grid grid-cols-4 gap-1.5">
          <label
            v-for="option in sizeOptions" :key="option.value" :title="option.title"
            class="relative flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-line px-1 text-sm text-dim transition-colors hover:border-edge hover:text-ink has-checked:border-ink has-checked:bg-line has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          ><input v-model="sizeName" type="radio" name="size" :value="option.value" class="sr-only">{{ option.name }}</label>
        </div>
      </fieldset>
      <p v-if="sizeName === 'Enlace'" class="text-sm text-dim">Para la vista previa al compartir una dirección. En 1x queda en 1200 × 630.</p>
      <div v-if="sizeName === 'custom'" class="grid grid-cols-2 gap-3 text-sm">
        <label class="text-dim">Ancho<input type="number" class="number mt-1.5 h-9 w-full px-2.5" :min="SIZE_LIMITS.min" :max="SIZE_LIMITS.max" :value="size.width" @change="setSide('width', $event)"></label>
        <label class="text-dim">Alto<input type="number" class="number mt-1.5 h-9 w-full px-2.5" :min="SIZE_LIMITS.min" :max="SIZE_LIMITS.max" :value="size.height" @change="setSide('height', $event)"></label>
        <p class="col-span-2 text-dim">Entre {{ SIZE_LIMITS.min }} y {{ SIZE_LIMITS.max }} px. En 2x se descarga al doble.</p>
      </div>
    </section>
  </div>
</template>
