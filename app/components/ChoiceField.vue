<script setup lang="ts" generic="T extends string | number">
// Opciones excluyentes, todas a la vista
const { label, options, hideLabel = false } = defineProps<{
  label: string
  options: { value: T, name: string, disabled?: boolean }[]
  hideLabel?: boolean
}>()
const value = defineModel<T>({ required: true })
const name = useId()
</script>

<template>
  <fieldset>
    <legend :class="hideLabel ? 'sr-only' : 'mb-1.5 text-sm text-dim'">{{ label }}</legend>
    <div class="flex rounded-md border border-edge bg-field p-0.5">
      <label
        v-for="option in options" :key="option.value"
        class="relative flex min-h-8 flex-auto cursor-pointer items-center justify-center rounded px-2 text-sm whitespace-nowrap text-dim transition-colors hover:text-ink has-checked:bg-line has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-ink has-disabled:cursor-default has-disabled:opacity-45 has-disabled:hover:text-dim"
      >
        <input v-model="value" type="radio" :name="name" :value="option.value" :disabled="option.disabled" class="sr-only">
        {{ option.name }}
      </label>
    </div>
  </fieldset>
</template>
