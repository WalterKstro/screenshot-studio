<script setup lang="ts">
import type { Capture, SavedComposition } from '~~/shared/composition'

const image = useState<Capture | null>('ownImage', () => null)
const { data: recent, error, refresh } = await useFetch<SavedComposition[]>('/api/compositions', { key: 'recent', default: () => [] })

// Aviso de otra página, como una Composición que ya no existe. Se muestra una sola vez
const notice = useState('notice', () => '')
onBeforeUnmount(() => { notice.value = '' })

function withUrl(url: string) {
  image.value = null
  // Escribirla otra vez es pedir el sitio como está ahora
  forgetCaptures(url)
  navigateTo({ path: '/templates', query: { url } })
}
const many = ref(false)
function withUrls(urls: string[]) {
  image.value = null
  urls.forEach(forgetCaptures)
  navigateTo({ path: '/templates', query: { url: urls } })
}
const { finished } = useBatch()
// Cada sitio que termina ya es una Composición más
watch(finished, () => refresh())
function withImage(capture: Capture) {
  image.value = capture
  navigateTo('/templates')
}
</script>

<template>
  <main class="mx-auto flex min-h-dvh flex-col justify-center px-6" :class="recent.length ? 'max-w-5xl py-[12vh]' : 'max-w-2xl pb-[12vh]'">
    <div class="w-full max-w-2xl">
      <p role="alert" class="text-error" :class="{ 'mb-6': notice }">{{ notice }}</p>
      <h1 class="text-3xl font-semibold tracking-tight">¿Qué sitio quieres mostrar?</h1>
      <p v-if="!recent.length" class="mt-3 max-w-[58ch] text-dim">
        Se captura en alta resolución y la ves en varias plantillas. Eliges una, ajustas el marco, el ángulo y el fondo, y descargas la imagen.
      </p>
      <ManyUrlsForm v-if="many" class="mt-8" @go="withUrls" />
      <UrlForm v-else main action="Capturar" class="mt-8" @go="withUrl" />
      <button type="button" class="text-button mt-3 text-dim" @click="many = !many">{{ many ? 'Capturar un solo sitio' : 'Capturar varios sitios con el mismo estilo' }}</button>
      <div class="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-dim">
        <span>¿El sitio pide iniciar sesión?</span>
        <UploadButton label="Sube tu propia imagen" @uploaded="withImage" />
      </div>
      <p v-if="error" role="alert" class="mt-10 text-error">
        No se pudieron cargar tus composiciones.
        <button type="button" class="button button-small ml-2 text-ink" @click="refresh()">Reintentar</button>
      </p>
    </div>
    <BatchProgress class="mt-12" />
    <RecentCompositions v-if="recent.length" :compositions="recent" class="mt-20" @changed="refresh" />
    <BackupSection :compositions="recent.length" class="mt-20" @restored="refresh" />
  </main>
</template>
