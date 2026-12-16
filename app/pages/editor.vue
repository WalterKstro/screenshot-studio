<script setup lang="ts">
import { backgroundCss, backgrounds } from '~~/shared/composition'

definePageMeta({
  // Sin una Captura en curso no hay nada que editar
  middleware: () => { if (useStudio().status.value === 'idle') return navigateTo('/') },
})

const { url, status, error, background, composition, exporting, exportError, download } = useStudio()
const host = computed(() => url.value && new URL(url.value).host)
const announcement = computed(() => {
  if (exporting.value) return 'Generando la imagen'
  return { idle: '', capturing: `Capturando ${host.value}`, ready: 'Captura lista', error: '' }[status.value]
})
</script>

<template>
  <div class="grid min-h-dvh grid-rows-[auto_1fr] lg:h-dvh">
    <header class="flex flex-wrap items-start gap-x-6 gap-y-3 border-b border-line bg-panel px-5 py-3">
      <NuxtLink to="/" class="flex min-h-11 items-center font-semibold tracking-tight underline-offset-4 hover:underline">Screenshot Studio</NuxtLink>
      <div class="order-last w-full max-w-xl md:order-none md:w-auto md:flex-1">
        <UrlForm :initial="url" :server-error="error" :action="status === 'error' ? 'Reintentar' : 'Volver a capturar'" />
      </div>
      <div class="ml-auto text-right">
        <button type="button" class="button button-main min-w-40" :disabled="status !== 'ready' || exporting" @click="download">
          {{ exporting ? 'Generando…' : 'Descargar PNG' }}
        </button>
        <p role="alert" class="max-w-64 text-error" :class="{ 'mt-2': exportError }">{{ exportError }}</p>
      </div>
    </header>

    <div class="grid min-h-0 lg:grid-cols-[1fr_18rem]">
      <main class="min-h-0 p-5 lg:p-10">
        <h1 class="sr-only">Editor</h1>
        <p role="status" class="sr-only">{{ announcement }}</p>
        <div class="stage grid h-[60vw] place-items-center lg:h-full">
          <CompositionView :composition="composition">
            <div class="grid size-full place-items-center text-dim" :class="{ waiting: status === 'capturing' }">
              <p class="px-6 text-center">
                {{ status === 'capturing' ? `Capturando ${host}…` : 'Sin captura' }}
              </p>
            </div>
          </CompositionView>
        </div>
      </main>

      <aside class="border-line bg-panel p-5 max-lg:border-t lg:overflow-y-auto lg:border-l" aria-label="Ajustes">
        <fieldset>
          <legend class="mb-3 font-semibold">Fondo</legend>
          <div class="grid grid-cols-4 gap-x-2 gap-y-3">
            <label v-for="option in backgrounds" :key="option.name" class="swatch cursor-pointer text-center text-sm text-dim has-checked:text-ink">
              <input v-model="background" type="radio" name="background" :value="option.value" class="sr-only">
              <span class="mb-1.5 block aspect-square rounded-md border border-line" :style="{ background: backgroundCss(option.value) }" />
              {{ option.name }}
            </label>
          </div>
        </fieldset>
        <dl class="mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-line pt-5">
          <dt class="text-dim">Marco</dt>
          <dd class="text-right">MacBook Pro 14"</dd>
          <dt class="text-dim">Tamaño</dt>
          <dd class="text-right tabular-nums">3200 × 1800</dd>
        </dl>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.stage {
  container-type: size;
  --u: min(100cqw / 1600, 100cqh / 900);
}
.swatch:has(:checked) span { outline: 2px solid var(--color-ink); outline-offset: 2px; }
.swatch:has(:focus-visible) span { outline: 3px solid var(--color-ink); outline-offset: 3px; }
.swatch:hover span { border-color: var(--color-dim); }
.waiting p { animation: waiting 1.6s ease-in-out infinite alternate; }
@keyframes waiting { to { opacity: 0.55; } }
@media (prefers-reduced-motion: reduce) { .waiting p { animation: none; } }
</style>
