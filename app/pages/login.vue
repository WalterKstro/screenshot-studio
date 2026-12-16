<script setup lang="ts">
const password = ref('')
const visible = ref(false)
const busy = ref(false)
const error = ref('')
const input = useTemplateRef('input')

async function submit() {
  busy.value = true
  error.value = ''
  try {
    await $fetch('/api/login', { method: 'POST', body: { password: password.value } })
    await navigateTo('/')
  }
  catch (e) {
    error.value = (e as { data?: { message?: string } }).data?.message || 'No hay conexión con el servidor. Inténtalo de nuevo.'
    busy.value = false
    await nextTick()
    input.value?.focus()
  }
}
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 pb-[12vh]">
    <h1 class="mb-8 text-2xl font-semibold tracking-tight">Screenshot Studio</h1>
    <form method="post" @submit.prevent="submit">
      <label for="password" class="mb-2 block text-dim">Contraseña</label>
      <div class="flex gap-2">
        <input
          id="password" ref="input" v-model="password" name="password" :type="visible ? 'text' : 'password'" autocomplete="current-password"
          enterkeyhint="go" required autofocus class="field" :aria-invalid="!!error" aria-describedby="password-error" @input="error = ''"
        >
        <button type="button" class="button w-24" :aria-pressed="visible" aria-label="Mostrar contraseña" @click="visible = !visible">
          {{ visible ? 'Ocultar' : 'Mostrar' }}
        </button>
      </div>
      <p id="password-error" role="alert" class="text-error" :class="{ 'mt-2': error }">{{ error }}</p>
      <button type="submit" class="button button-main mt-5 w-full" :disabled="busy">{{ busy ? 'Entrando…' : 'Entrar' }}</button>
    </form>
  </main>
</template>
