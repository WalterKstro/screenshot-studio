<script setup lang="ts">
import { devices, type DeviceId } from '~~/shared/frames'

// Dispositivo genérico: mismas medidas que el realista, dibujo propio y sin marcas (ADR 0004)
const { device } = defineProps<{ device: DeviceId }>()

const round = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`

const shape = computed(() => {
  const { visible, screen } = devices[device]
  const s = { x: screen.x - visible.x, y: screen.y - visible.y, w: screen.width, h: screen.height }
  const { width: W, height: H } = visible
  // Cuerpo alrededor de la pantalla, con el hueco recortado
  const body = (edge: number, r: number, inner: number, bottom = edge) =>
    `${round(s.x - edge, s.y - edge, s.w + 2 * edge, s.h + edge + bottom, r)}${round(s.x, s.y, s.w, s.h, inner)}`
  return { s, W, H, body }
})
</script>

<template>
  <svg :viewBox="`0 0 ${shape.W} ${shape.H}`" aria-hidden="true">
    <template v-if="device === 'macbook-pro-14'">
      <path :d="shape.body(54, 84, 22, 80)" fill="#1d1f22" fill-rule="evenodd" />
      <circle :cx="shape.W / 2" :cy="shape.s.y - 27" r="9" fill="#3b3f45" />
      <path :d="`M0 ${shape.H - 250}h${shape.W}v90q0 130 -150 130h${-(shape.W - 300)}q-150 0 -150 -130z`" fill="#c3c7cd" />
      <path :d="`M0 ${shape.H - 250}h${shape.W}v16h${-shape.W}z`" fill="#dfe2e6" />
      <path :d="`M${shape.W / 2 - 330} ${shape.H - 250}h660q0 62 -70 62h-520q-70 0 -70 -62z`" fill="#a4a9b1" />
    </template>
    <template v-else-if="device === 'imac-24'">
      <path :d="`M${shape.W / 2 - 520} ${shape.H - 900}h1040l60 850h-1160z`" fill="#b4b9c0" />
      <path :d="round(shape.W / 2 - 720, shape.H - 64, 1440, 64, 28)" fill="#c9cdd3" />
      <path :d="shape.body(116, 90, 0, 500)" fill="#d5d8dd" fill-rule="evenodd" />
      <path :d="`${round(shape.s.x - 70, shape.s.y - 70, shape.s.w + 140, shape.s.h + 140, 40)}M${shape.s.x} ${shape.s.y}h${shape.s.w}v${shape.s.h}h${-shape.s.w}z`" fill="#1d1f22" fill-rule="evenodd" />
    </template>
    <template v-else-if="device === 'ipad-pro-11'">
      <path :d="shape.body(94, 150, 56)" fill="#b9bec5" fill-rule="evenodd" />
      <path :d="shape.body(80, 136, 56)" fill="#1d1f22" fill-rule="evenodd" />
    </template>
    <template v-else>
      <path :d="shape.body(46, 226, 180)" fill="#8d939b" fill-rule="evenodd" />
      <path :d="shape.body(36, 216, 180)" fill="#1d1f22" fill-rule="evenodd" />
      <circle :cx="shape.W / 2" :cy="shape.s.y + 93" r="36" fill="#0b0c0d" />
    </template>
  </svg>
</template>
