<script setup lang="ts">
import type { DraftComposition } from '~~/shared/composition'
import type { ListedTemplate } from '~~/shared/templates'

// Las Plantillas para elegir una, cada una como quedaría
const { templates, preview, failed = false, disabled = false, heading = 'h2' } = defineProps<{
  templates: ListedTemplate[]
  preview: (t: ListedTemplate) => DraftComposition
  /** Lo que falta ya no se está capturando */
  failed?: boolean
  disabled?: boolean
  heading?: 'h2' | 'h3'
}>()
defineEmits<{ choose: [t: ListedTemplate] }>()

const groups = computed(() => [
  { title: 'Tus plantillas', templates: templates.filter(t => !t.included) },
  { title: 'Incluidas', templates: templates.filter(t => t.included) },
].filter(g => g.templates.length))
</script>

<template>
  <div class="space-y-8">
    <section v-for="group in groups" :key="group.title" :aria-label="group.title">
      <component :is="heading" v-if="groups.length > 1" class="mb-4 text-lg font-semibold">{{ group.title }}</component>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-x-6 gap-y-8">
        <li v-for="t in group.templates" :key="t.id" class="min-w-0">
          <button type="button" class="group block w-full cursor-pointer rounded-md text-left disabled:cursor-default disabled:opacity-50" :disabled="disabled" @click="$emit('choose', t)">
            <CompositionThumb v-slot="{ index }" :composition="preview(t)" class="group-enabled:group-hover:border-edge">
              <span v-if="index === 0" class="grid size-full place-items-center text-xs text-dim">{{ failed ? 'Sin captura' : 'Capturando…' }}</span>
            </CompositionThumb>
            <span class="mt-2.5 block truncate font-medium underline-offset-4 group-enabled:group-hover:underline">{{ t.name }}</span>
          </button>
          <slot :template="t" />
        </li>
      </ul>
    </section>
  </div>
</template>
