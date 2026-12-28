<script setup lang="ts">
import { normalizeUrl } from '~~/shared/url'

const { initial = '', serverError = '', action, main = false } = defineProps<{
  initial?: string
  serverError?: string
  action: string
  main?: boolean
}>()
/** Solo se emite con una dirección válida, ya completa */
const emit = defineEmits<{ go: [url: string] }>()

const value = ref(initial)
const invalid = ref(false)
const input = useTemplateRef('input')
watch(() => initial, (v) => { value.value = v })

const message = computed(() => invalid.value ? 'Esa dirección no es válida. Escribe algo como ejemplo.com' : serverError)

function submit() {
  const url = normalizeUrl(value.value)
  invalid.value = !url
  if (url) emit('go', url)
  else input.value?.focus()
}
</script>

<template>
  <form class="w-full" novalidate @submit.prevent="submit">
    <label for="url" :class="main ? 'mb-2 block text-dim' : 'sr-only'">Dirección del sitio</label>
    <div class="flex gap-2">
      <input
        id="url" ref="input" v-model="value" name="url" type="text" inputmode="url" autocomplete="url" autocapitalize="none"
        autocorrect="off" spellcheck="false" enterkeyhint="go" required placeholder="ejemplo.com" class="field"
        :aria-invalid="!!message" aria-describedby="url-error" :autofocus="main" @input="invalid = false"
      >
      <button type="submit" :title="action" class="button" :class="{ 'button-main': main }"><slot>{{ action }}</slot></button>
    </div>
    <p id="url-error" role="alert" class="text-error" :class="{ 'mt-2': message }">{{ message }}</p>
  </form>
</template>
