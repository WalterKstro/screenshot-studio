<script setup lang="ts">
import { backgroundStyle, lightness, PERSPECTIVE, sceneWidth, type DraftComposition } from '~~/shared/composition'
import { BROWSER_BAR, devices, frameGeometry, viewports } from '~~/shared/frames'

// Dibuja la Composición. Lo usan el editor y la Exportación, para que siempre coincidan.
// --u es un píxel de la Composición: 1px al exportar; en el editor, lo que quepa en pantalla.
const { composition, factor = 1, selected = -1, small = false } = defineProps<{
  composition: DraftComposition
  /** Veces que cada Escena se dibuja más grande antes de reducirse: conserva la nitidez en 3D (ADR 0002) */
  factor?: number
  /** Escena que el editor resalta */
  selected?: number
  /** Miniatura: usa imágenes ligeras y solo las carga al acercarse a la pantalla */
  small?: boolean
}>()

const imageUrl = (id: string) => `/api/captures/${id}${small ? '?small' : ''}`
const loading = small ? 'lazy' : undefined

const u = (n: number) => `calc(var(--u) * ${Math.round(n * 1000) / 1000})`
// La pantalla se mete unos píxeles bajo el Dispositivo: si encajan justas, el Fondo asoma por la junta
const TUCK = 4

const scenes = computed(() => composition.scenes.map((scene) => {
  const { frame, rotate } = scene
  const g = frameGeometry(frame)
  const width = sceneWidth(scene, composition.size)
  const height = width * g.height / g.width
  const k = width * factor / g.width
  const device = frame.type === 'device' ? devices[frame.device] : null
  const tuck = device ? TUCK : 0
  const topColor = scene.capture?.topColor ?? '#242424'
  const dark = frame.type === 'browser' && frame.theme === 'dark'
  return {
    scene,
    device,
    dark,
    unit: (n: number) => u(n * k * (frame.type === 'device' ? viewports[frame.device].density : 1)),
    lightStatus: lightness(topColor) < 0.5,
    // La sombra va en un contenedor sin girar: cae siempre hacia abajo, como la luz de una habitación
    shadow: scene.shadow
      ? { filter: `drop-shadow(0 ${u(height * 0.035)} ${u(height * 0.045)} rgb(0 0 0 / ${scene.shadow / 100 * 0.7}))` }
      : undefined,
    box: {
      width: u(width * factor),
      height: u(height * factor),
      left: u(scene.x - width * factor / 2),
      top: u(scene.y - height * factor / 2),
      transform: `perspective(${u(PERSPECTIVE)}) rotateX(${rotate.x}deg) rotateY(${rotate.y}deg) rotateZ(${rotate.z}deg) scale(${1 / factor})`,
      willChange: factor > 1 ? 'transform' : undefined,
    },
    outline: { outlineWidth: u(3 * factor), outlineOffset: u(8 * factor), borderRadius: u(8 * factor) },
    bar: {
      height: u(BROWSER_BAR * k),
      borderRadius: frame.type === 'browser' ? `${u(frame.radius * k)} ${u(frame.radius * k)} 0 0` : undefined,
      background: dark ? '#2b2d31' : '#eceef0',
      color: dark ? '#c9ccd1' : '#50555c',
    },
    screen: {
      left: u((g.screen.x - tuck) * k),
      top: u((g.screen.y - tuck) * k),
      width: u((g.screen.width + tuck * 2) * k),
      height: u((g.screen.height + tuck * 2) * k),
      borderRadius: g.radius.map(r => u(r * k)).join(' '),
      background: topColor,
    },
    strip: g.strip ? { left: u(tuck * k), top: u(tuck * k), width: u(g.screen.width * k), height: u(g.strip * k) } : null,
    image: {
      left: u(tuck * k),
      top: u((g.strip + tuck) * k),
      width: u(g.screen.width * k),
      height: u((g.screen.height - g.strip) * k),
    },
    file: device && {
      left: u(-device.visible.x * k),
      top: u(-device.visible.y * k),
      width: u(device.file.width * k),
      height: u(device.file.height * k),
    },
  }
}))
</script>

<template>
  <div
    class="relative overflow-hidden"
    :style="{ width: u(composition.size.width), height: u(composition.size.height), ...backgroundStyle(composition.background, u) }"
  >
    <img v-if="composition.background.type === 'image'" :src="imageUrl(composition.background.id)" :loading="loading" alt="" class="absolute inset-0 size-full object-cover">
    <div v-for="(s, i) in scenes" :key="i" class="pointer-events-none absolute inset-0" :style="s.shadow">
      <div class="pointer-events-auto absolute" :data-scene="i" :style="s.box">
        <div v-if="s.scene.frame.type === 'browser'" class="absolute inset-x-0 top-0 flex items-center" :style="s.bar">
          <svg viewBox="0 0 60 12" aria-hidden="true" :style="{ width: s.unit(60), marginLeft: s.unit(18) }">
            <circle cx="6" cy="6" r="6" fill="#ee6a5f" /><circle cx="26" cy="6" r="6" fill="#f5bd4f" /><circle cx="46" cy="6" r="6" fill="#61c454" />
          </svg>
          <span
            v-if="s.scene.frame.showUrl" class="absolute inset-x-0 mx-auto truncate text-center"
            :style="{ width: s.unit(560), height: s.unit(28), lineHeight: s.unit(28), fontSize: s.unit(14), paddingInline: s.unit(14), borderRadius: s.unit(7), background: s.dark ? '#1c1d20' : '#ffffff' }"
          >{{ s.scene.address }}</span>
        </div>
        <div class="absolute overflow-hidden" :style="s.screen">
          <img v-if="s.scene.capture" :key="s.scene.capture.id" :src="imageUrl(s.scene.capture.id)" :loading="loading" alt="" draggable="false" class="absolute max-w-none object-cover object-top" :style="s.image">
          <slot v-else :index="i" />
          <div v-if="s.strip && s.device?.status && s.scene.capture" class="absolute" :style="s.strip">
            <StatusBar :light="s.lightStatus" :phone="s.device.short === 'iPhone'" :unit="s.unit" />
          </div>
        </div>
        <template v-if="s.scene.frame.type === 'device' && s.file">
          <img v-if="s.scene.frame.style === 'realistic'" :src="`/api/frames/${s.scene.frame.device}`" :loading="loading" alt="" draggable="false" class="absolute max-w-none" :style="s.file">
          <GenericDevice v-else :device="s.scene.frame.device" class="absolute inset-0 size-full" />
        </template>
        <div v-if="i === selected" class="absolute inset-0 outline-dashed outline-white mix-blend-difference" :style="s.outline" />
      </div>
    </div>
  </div>
</template>
