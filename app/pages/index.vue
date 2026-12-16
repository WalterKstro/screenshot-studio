<script setup lang="ts">
import type { Capture } from '~~/shared/composition'

const { url, scenes, addScene } = useStudio()

function withImage(capture: Capture) {
  scenes.value = []
  addScene(capture)
  navigateTo('/editor')
}
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 pb-[12vh]">
    <h1 class="text-3xl font-semibold tracking-tight">¿Qué sitio quieres mostrar?</h1>
    <p class="mt-3 mb-8 max-w-[58ch] text-dim">
      Se captura en alta resolución y se coloca dentro de un dispositivo. Después ajustas el marco, el ángulo y el fondo, y descargas la imagen.
    </p>
    <UrlForm main :initial="url" action="Capturar" @started="navigateTo('/editor')" />
    <div class="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-dim">
      <span>¿El sitio pide iniciar sesión?</span>
      <UploadButton label="Sube tu propia imagen" @uploaded="withImage" />
    </div>
  </main>
</template>
