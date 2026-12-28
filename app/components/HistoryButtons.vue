<script setup lang="ts">
const { canUndo, canRedo, message, undo, redo } = useHistory()
// Sin nada que deshacer siguen recibiendo el foco: si se desactivaran, el teclado lo perdería
const buttons = computed(() => [
  { name: 'Deshacer', keys: 'Cmd o Ctrl + Z', on: canUndo.value, action: undo, flip: false },
  { name: 'Rehacer', keys: 'Cmd o Ctrl + Mayús + Z', on: canRedo.value, action: redo, flip: true },
])
</script>

<template>
  <div class="flex min-h-11 items-center gap-1">
    <button
      v-for="b in buttons" :key="b.name" type="button" :aria-label="b.name" :title="`${b.name} (${b.keys})`" :aria-disabled="!b.on"
      class="grid size-9 cursor-pointer place-items-center rounded-md transition-colors hover:bg-line aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent"
      @click="b.on && b.action()"
    >
      <svg viewBox="0 0 20 20" class="size-5" :class="{ '-scale-x-100': b.flip }" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.500 4 3.500 8l4 4M4 8h7.500a4.500 4.500 0 0 1 0 9H8" /></svg>
    </button>
    <p role="status" class="sr-only">{{ message }}</p>
  </div>
</template>
