<script setup lang="ts">
const { initial = '', serverError = '', action, main = false } = defineProps<{
  initial?: string
  serverError?: string
  action: string
  /** En el inicio: destaca el campo y empieza una Composición nueva */
  main?: boolean
}>()
const emit = defineEmits<{ started: [] }>()

const { start, startNew } = useStudio()
const value = ref(initial)
const invalid = ref(false)
const input = useTemplateRef('input')
watch(() => initial, (v) => { value.value = v })

const message = computed(() => invalid.value ? 'Esa dirección no es válida. Escribe algo como ejemplo.com' : serverError)

function submit() {
  invalid.value = !(main ? startNew : start)(value.value)
  if (invalid.value) input.value?.focus()
  else emit('started')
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
      <button type="submit" class="button" :class="{ 'button-main': main }">{{ action }}</button>
    </div>
    <p id="url-error" role="alert" class="text-error" :class="{ 'mt-2': message }">{{ message }}</p>
  </form>
</template>
