<script setup lang="ts">
import { displayUrl } from '~~/shared/url'

const { sites, finished, failed, working, retry, clear } = useBatch()
const heading = useTemplateRef('heading')
function again(site: BatchSite) {
  retry(site)
  // El botón desaparece al reintentar
  heading.value?.focus()
}
const current = computed(() => sites.value.find(s => s.status === 'capturing'))
</script>

<template>
  <section v-if="sites.length" aria-labelledby="batch-title" class="rounded-lg border border-line bg-panel p-5">
    <div class="flex items-start justify-between gap-6">
      <div class="min-w-0">
        <h2 id="batch-title" ref="heading" tabindex="-1" class="font-semibold outline-none">{{ working ? 'Preparando tus sitios' : failed.length ? 'Algunos sitios fallaron' : 'Tus sitios están listos' }}</h2>
        <p role="status" class="mt-1 text-dim">
          {{ finished }} de {{ sites.length }} listos.
          <template v-if="current">Capturando <span class="break-words text-ink">{{ displayUrl(current.url) }}</span>. Deja esta pestaña abierta.</template>
        </p>
      </div>
      <button v-if="!working" type="button" class="button button-small" @click="clear">Cerrar</button>
    </div>
    <ul v-if="failed.length" class="mt-4 space-y-3">
      <li v-for="site in failed" :key="site.url" class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p class="min-w-0 flex-1 basis-64"><span class="break-words">{{ displayUrl(site.url) }}</span><span class="block text-sm text-error">{{ site.error }}</span></p>
        <button type="button" class="button button-small" :aria-label="`Reintentar ${displayUrl(site.url)}`" @click="again(site)">Reintentar</button>
      </li>
    </ul>
  </section>
</template>
