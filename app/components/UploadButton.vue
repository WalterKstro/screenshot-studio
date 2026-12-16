<script setup lang="ts">
import type { Capture } from '~~/shared/composition'

const { label } = defineProps<{ label: string }>()
const emit = defineEmits<{ uploaded: [capture: Capture] }>()
const { upload } = useStudio()
const busy = ref(false)
const error = ref('')

async function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  busy.value = true
  error.value = ''
  try { emit('uploaded', await upload(file)) }
  catch (e) { error.value = (e as Error).message }
  finally { busy.value = false }
}
</script>

<template>
  <div>
    <label class="button button-small w-full has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink" :class="{ 'opacity-50': busy }">
      <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" class="sr-only" :disabled="busy" @change="pick">
      {{ busy ? 'Subiendo…' : label }}
    </label>
    <p role="alert" class="text-sm text-error" :class="{ 'mt-1.5': error }">{{ error }}</p>
  </div>
</template>
