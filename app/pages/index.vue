<script setup lang="ts">
const { url } = useStudio()
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 pb-[12vh]">
    <h1 class="text-3xl font-semibold tracking-tight">¿Qué sitio quieres mostrar?</h1>
    <p class="mt-3 mb-8 max-w-[58ch] text-dim">
      Se captura en alta resolución y se coloca dentro de un MacBook. Después eliges el fondo y descargas la imagen.
    </p>
    <UrlForm main :initial="url" action="Capturar" @started="navigateTo('/editor')" />
  </main>
</template>
