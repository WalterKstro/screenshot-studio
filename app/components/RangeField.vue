<script setup lang="ts">
const { label, min, max, step = 1, unit = '' } = defineProps<{ label: string, min: number, max: number, step?: number, unit?: string }>()
const value = defineModel<number>({ required: true })
const id = useId()

function type(event: Event) {
  const input = event.target as HTMLInputElement
  const n = input.valueAsNumber
  if (Number.isFinite(n)) value.value = Math.min(max, Math.max(min, n))
  input.value = String(value.value)
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-2 text-sm">
      <label :for="id" class="text-dim">{{ label }}</label>
      <span class="flex items-center gap-1 tabular-nums">
        <input type="number" class="number w-14 text-right" :aria-label="`${label}, valor exacto`" :min="min" :max="max" :step="step" :value="value" @change="type">
        <span class="w-4 text-dim">{{ unit }}</span>
      </span>
    </div>
    <input :id="id" v-model.number="value" type="range" class="block h-6 w-full cursor-pointer" :min="min" :max="max" :step="step">
  </div>
</template>
