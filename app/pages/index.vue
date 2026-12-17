<script setup lang="ts">
import type { Capture, SavedComposition } from '~~/shared/composition'

const { startWithImage } = useStudio()
const { data: recent, error, refresh } = await useFetch<SavedComposition[]>('/api/compositions', { key: 'recent', default: () => [] })

// Aviso de otra página, como una Composición que ya no existe. Se muestra una sola vez
const notice = useState('notice', () => '')
onBeforeUnmount(() => { notice.value = '' })

function withImage(capture: Capture) {
  startWithImage(capture)
  navigateTo('/editor')
}
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center px-6" :class="recent.length ? 'py-[12vh]' : 'pb-[12vh]'">
    <div class="mx-auto w-full max-w-2xl">
      <p role="alert" class="text-error" :class="{ 'mb-6': notice }">{{ notice }}</p>
      <h1 class="text-3xl font-semibold tracking-tight">¿Qué sitio quieres mostrar?</h1>
      <p class="mt-3 mb-8 max-w-[58ch] text-dim">
        Se captura en alta resolución y se coloca dentro de un dispositivo. Después ajustas el marco, el ángulo y el fondo, y descargas la imagen.
      </p>
      <UrlForm main action="Capturar" @started="navigateTo('/editor')" />
      <div class="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-dim">
        <span>¿El sitio pide iniciar sesión?</span>
        <UploadButton label="Sube tu propia imagen" @uploaded="withImage" />
      </div>
      <p v-if="error" role="alert" class="mt-10 text-error">
        No se pudieron cargar tus composiciones.
        <button type="button" class="button button-small ml-2 text-ink" @click="refresh()">Reintentar</button>
      </p>
    </div>
    <RecentCompositions v-if="recent.length" :compositions="recent" class="mt-20" @changed="refresh" />
  </main>
</template>
