<script setup lang="ts">
const { label } = defineProps<{ label: string }>()
const value = defineModel<string>({ required: true })
const id = useId()

function type(event: Event) {
  const input = event.target as HTMLInputElement
  let text = input.value.trim().replace(/^#?/, '#').toLowerCase()
  if (/^#[0-9a-f]{3}$/.test(text)) text = `#${[...text.slice(1)].map(c => c + c).join('')}`
  if (/^#[0-9a-f]{6}$/.test(text)) value.value = text
  input.value = value.value
}
</script>

<template>
  <div>
    <label :for="id" class="mb-1.5 block text-sm text-dim">{{ label }}</label>
    <div class="flex gap-1.5">
      <input v-model="value" type="color" class="color h-9 w-8 shrink-0 cursor-pointer rounded-md border border-edge" :aria-label="`${label}: abrir selector`">
      <input :id="id" type="text" :value="value" spellcheck="false" autocomplete="off" maxlength="7" class="number h-9 w-full min-w-0 uppercase" @change="type">
    </div>
  </div>
</template>
