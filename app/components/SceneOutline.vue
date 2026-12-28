<script setup lang="ts">
import { corners } from '~~/shared/centering'

// Contorno de la Escena seleccionada y sus esquinas para escalarla. Va sobre la Composición: ni otra Escena
// lo tapa ni el borde de la imagen lo corta
const { scene, size } = useStudio()

/** Separación entre la Escena y su contorno, en píxeles de la Composición */
const MARGIN = 8
const points = computed(() => (scene.value ? corners(scene.value, size.value, MARGIN) : []))

const CURSORS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize']
const handles = computed(() => {
  const center = { x: points.value.reduce((sum, p) => sum + p.x, 0) / 4, y: points.value.reduce((sum, p) => sum + p.y, 0) / 4 }
  return points.value.map((p) => {
    // La flecha sigue a la esquina cuando la Escena está girada
    const eighth = Math.round(Math.atan2(p.y - center.y, p.x - center.x) / (Math.PI / 4))
    return { left: `calc(var(--u) * ${p.x})`, top: `calc(var(--u) * ${p.y})`, cursor: CURSORS[(eighth + 8) % 4] }
  })
})
const outline = computed(() => points.value.map(p => `${p.x},${p.y}`).join(' '))
</script>

<template>
  <div aria-hidden="true" class="pointer-events-none absolute inset-0">
    <svg :viewBox="`0 0 ${size.width} ${size.height}`" class="absolute inset-0 size-full overflow-visible" fill="none">
      <polygon :points="outline" stroke="rgb(0 0 0 / 0.6)" stroke-width="3" vector-effect="non-scaling-stroke" />
      <polygon :points="outline" stroke="#fff" stroke-width="1.5" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" />
    </svg>
    <span
      v-for="(style, i) in handles" :key="i" :data-corner="i" :style="style"
      class="pointer-events-auto absolute grid size-6 -translate-1/2 touch-none place-items-center before:size-2.5 before:rounded-xs before:bg-white before:shadow-[0_0_0_1.5px_rgb(0_0_0/0.7)]"
    />
  </div>
</template>
