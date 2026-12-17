<script setup lang="ts">
import { compositionName, type SavedComposition } from '~~/shared/composition'

const FIRST = 12
const { compositions } = defineProps<{ compositions: SavedComposition[] }>()
const emit = defineEmits<{ changed: [] }>()

const all = ref(false)
const shown = computed(() => (all.value ? compositions : compositions.slice(0, FIRST)))
const busy = ref(false)
const error = ref('')
const heading = useTemplateRef('heading')
const dialog = useTemplateRef('dialog')
const chosen = ref<SavedComposition | null>(null)

async function attempt(action: () => Promise<unknown>, failure: string) {
  busy.value = true
  error.value = ''
  try {
    await action()
    emit('changed')
  }
  catch (e) {
    if ((e as { statusCode?: number }).statusCode === 401) navigateTo('/login')
    error.value = failure
  }
  finally { busy.value = false }
}

const duplicate = (c: SavedComposition) =>
  attempt(() => $fetch('/api/compositions', { method: 'POST', body: c.document }), 'No se pudo duplicar. Inténtalo de nuevo.')

function ask(c: SavedComposition) {
  chosen.value = c
  dialog.value!.showModal()
}
async function remove() {
  const { id } = chosen.value!
  dialog.value!.close()
  await attempt(() => $fetch(`/api/compositions/${id}`, { method: 'DELETE' }), 'No se pudo borrar. Inténtalo de nuevo.')
  // El botón que abrió el diálogo ya no existe
  heading.value?.focus()
}
</script>

<template>
  <section aria-labelledby="recent-title">
    <h2 id="recent-title" ref="heading" tabindex="-1" class="text-lg font-semibold outline-none">Recientes</h2>
    <p role="alert" class="text-error" :class="{ 'mt-2': error }">{{ error }}</p>
    <ul class="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(16rem,100%),1fr))] gap-x-5 gap-y-8">
      <li v-for="c in shown" :key="c.id" class="min-w-0">
        <NuxtLink :to="`/editor/${c.id}`" class="group block rounded-md">
          <div class="thumb grid aspect-[16/10] place-items-center overflow-hidden rounded-md border border-line bg-field transition-colors group-hover:border-edge">
            <CompositionView
              inert small :composition="c.document" :class="{ checker: c.document.background.type === 'transparent' }"
              :style="{ '--u': `min(100cqw / ${c.document.size.width}, 100cqh / ${c.document.size.height})` }"
            />
          </div>
          <span class="mt-2.5 block truncate font-medium underline-offset-4 group-hover:underline">{{ compositionName(c.document) }}</span>
        </NuxtLink>
        <div class="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-dim">
          <NuxtTime :datetime="c.updatedAt" locale="es" day="numeric" month="short" year="numeric" hour="2-digit" minute="2-digit" class="mr-auto" />
          <button type="button" class="link" :disabled="busy" :aria-label="`Duplicar ${compositionName(c.document)}`" @click="duplicate(c)">Duplicar</button>
          <button type="button" class="link" :disabled="busy" :aria-label="`Borrar ${compositionName(c.document)}`" @click="ask(c)">Borrar</button>
        </div>
      </li>
    </ul>
    <button v-if="!all && compositions.length > FIRST" type="button" class="button mt-8" @click="all = true">Mostrar las {{ compositions.length }}</button>

    <dialog ref="dialog" aria-labelledby="delete-title" class="m-auto w-[min(26rem,calc(100vw-3rem))] rounded-lg border border-edge bg-panel p-6 text-ink backdrop:bg-black/60">
      <h2 id="delete-title" class="text-lg font-semibold">¿Borrar esta composición?</h2>
      <p class="mt-2 text-dim">Se borrará <span class="break-words text-ink">{{ chosen && compositionName(chosen.document) }}</span>. No se puede deshacer.</p>
      <div class="mt-6 flex justify-end gap-2.5">
        <button type="button" class="button" autofocus @click="dialog!.close()">Cancelar</button>
        <button type="button" class="button button-main" @click="remove">Borrar</button>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.thumb { container-type: size; }
.link { min-height: 2rem; cursor: pointer; text-underline-offset: 4px; }
.link:hover { color: var(--color-ink); text-decoration: underline; }
.link:disabled { cursor: default; opacity: 0.5; }
</style>
