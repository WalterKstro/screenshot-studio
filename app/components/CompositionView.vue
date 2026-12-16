<script setup lang="ts">
import { backgroundCss, devices, type DraftComposition } from '~~/shared/composition'

// Dibuja la Composición. Lo usan el editor y la Exportación, para que siempre coincidan.
// --u es un píxel de la Composición: 1px al exportar; en el editor, lo que quepa en pantalla.
const { composition, factor = 1 } = defineProps<{
  composition: DraftComposition
  /** Veces que cada Escena se dibuja más grande antes de reducirse: conserva la nitidez en 3D (ADR 0002) */
  factor?: number
}>()

const u = (n: number) => `calc(var(--u) * ${n})`
// La pantalla se mete unos píxeles bajo el Marco: si encajan justas, el Fondo asoma por la junta
const TUCK = 4

const scenes = computed(() => composition.scenes.map((scene) => {
  const { frame, screen, density, strip } = devices[scene.device]
  const height = scene.width * frame.height / frame.width
  const k = scene.width * factor / frame.width
  const { x, y, z } = scene.rotate
  return {
    capture: scene.capture,
    frameUrl: `/api/frames/${scene.device}`,
    box: {
      width: u(scene.width * factor),
      height: u(height * factor),
      left: u(scene.x - scene.width * (factor - 1) / 2),
      top: u(scene.y - height * (factor - 1) / 2),
      transform: `perspective(${u(2200)}) rotateX(${x}deg) rotateY(${y}deg) rotateZ(${z}deg) scale(${1 / factor})`,
      willChange: factor > 1 ? 'transform' : undefined,
    },
    screen: {
      left: u((screen.x - TUCK) * k),
      top: u((screen.y - TUCK) * k),
      width: u((screen.width + TUCK * 2) * k),
      height: u((screen.height + TUCK * 2) * k),
      borderRadius: screen.radius.map(r => u(r * k)).join(' '),
      background: scene.capture?.topColor ?? '#242424',
    },
    image: {
      left: u(TUCK * k),
      top: u((strip * density + TUCK) * k),
      width: u(screen.width * k),
      height: u((screen.height - strip * density) * k),
    },
  }
}))
</script>

<template>
  <div
    class="relative overflow-hidden"
    :style="{ width: u(composition.size.width), height: u(composition.size.height), background: backgroundCss(composition.background) }"
  >
    <div v-for="(scene, i) in scenes" :key="i" class="absolute" :style="scene.box">
      <div class="absolute overflow-hidden" :style="scene.screen">
        <img v-if="scene.capture" :key="scene.capture.id" :src="`/api/captures/${scene.capture.id}`" alt="" class="absolute max-w-none" :style="scene.image">
        <slot v-else />
      </div>
      <img :src="scene.frameUrl" alt="" class="absolute inset-0 size-full max-w-none">
    </div>
  </div>
</template>
