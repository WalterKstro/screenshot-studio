<script setup lang="ts">
import type { DraftComposition } from '~~/shared/composition'

// Miniatura de una Composición o una Plantilla, completa y centrada en un marco de tamaño fijo
const { composition } = defineProps<{ composition: DraftComposition }>()
</script>

<template>
  <div class="thumb grid aspect-[16/10] place-items-center overflow-hidden rounded-md border border-line bg-field transition-colors">
    <CompositionView
      aria-hidden="true" small :composition="composition" :class="{ checker: composition.background.type === 'transparent' }"
      :style="{ '--u': `min(100cqw / ${composition.size.width}, 100cqh / ${composition.size.height})` }"
    >
      <template #default="{ index }"><slot :index="index" /></template>
    </CompositionView>
  </div>
</template>

<style scoped>
.thumb { container-type: size; }
</style>
