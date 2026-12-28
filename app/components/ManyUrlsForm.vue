<script setup lang="ts">
import { MAX_URLS, parseUrls } from '~~/shared/url'

const emit = defineEmits<{ go: [urls: string[]] }>()
const text = ref('')
const error = ref('')
const input = useTemplateRef('input')
onMounted(() => input.value?.focus())

function submit() {
  const { urls, invalid } = parseUrls(text.value)
  if (invalid.length) error.value = `${invalid.length === 1 ? 'Esta dirección no es válida' : 'Estas direcciones no son válidas'}: ${invalid.join(', ')}`
  else if (!urls.length) error.value = 'Escribe al menos una dirección.'
  else if (urls.length > MAX_URLS) error.value = `Son ${urls.length} sitios y el máximo es ${MAX_URLS}. Quita algunos.`
  else return emit('go', urls)
  input.value?.focus()
}
</script>

<template>
  <form class="w-full" novalidate @submit.prevent="submit">
    <label for="urls" class="mb-2 block text-dim">Direcciones de los sitios, una por línea. Hasta {{ MAX_URLS }}</label>
    <textarea
      id="urls" ref="input" v-model="text" name="urls" rows="5" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false"
      :placeholder="'ejemplo.com\notro-ejemplo.com'" class="field block py-2.5" :aria-invalid="!!error" aria-describedby="urls-error" @input="error = ''"
    />
    <p id="urls-error" role="alert" class="break-words text-error" :class="{ 'mt-2': error }">{{ error }}</p>
    <button type="submit" class="button button-main mt-3">Elegir plantilla</button>
  </form>
</template>
