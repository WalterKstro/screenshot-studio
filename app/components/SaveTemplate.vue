<script setup lang="ts">
import { toTemplate, type ListedTemplate } from '~~/shared/templates'

const NEW = 'new'
const { toDocument } = useStudio()
const dialog = useTemplateRef('dialog')
const templates = ref<ListedTemplate[]>([])
const target = ref(NEW)
const name = ref('')
const busy = ref(false)
const error = ref('')
const done = ref('')

async function open() {
  target.value = NEW
  name.value = ''
  error.value = ''
  done.value = ''
  dialog.value!.showModal()
  try { templates.value = await $fetch<ListedTemplate[]>('/api/templates') }
  catch { error.value = 'No se pudieron cargar tus plantillas. Puedes guardar una nueva.' }
}

async function save() {
  const isNew = target.value === NEW
  if (isNew && !name.value.trim()) {
    error.value = 'Escribe un nombre para la plantilla.'
    return
  }
  busy.value = true
  error.value = ''
  const template = toTemplate(toDocument())
  try {
    if (isNew) await $fetch('/api/templates', { method: 'POST', body: { name: name.value, template } })
    else await $fetch(`/api/templates/${target.value}`, { method: 'PUT', body: template })
    done.value = `Se guardó «${isNew ? name.value.trim() : templates.value.find(t => t.id === target.value)!.name}».`
    dialog.value!.close()
  }
  catch (e) {
    const { statusCode } = e as { statusCode?: number }
    error.value = statusCode === 401
      ? 'Tu sesión terminó. Entra en otra pestaña y reintenta.'
      : statusCode === 404 ? 'Esa plantilla se borró. Guárdala como nueva.' : 'No se pudo guardar la plantilla. Inténtalo de nuevo.'
  }
  finally { busy.value = false }
}
</script>

<template>
  <section aria-labelledby="template-title">
    <h2 id="template-title" class="mb-2.5 font-semibold">Plantilla</h2>
    <button type="button" class="button button-small w-full" @click="open">Guardar como plantilla</button>
    <p role="status" class="text-sm break-words text-dim" :class="{ 'mt-2': done }">{{ done }}</p>

    <dialog ref="dialog" aria-labelledby="save-template-title" class="dialog">
      <form novalidate @submit.prevent="save">
        <h2 id="save-template-title" class="text-lg font-semibold">Guardar como plantilla</h2>
        <p class="mt-2 text-dim">Se guardan los marcos, su posición, el fondo y el tamaño, sin tu sitio. Las composiciones que ya hiciste no cambian.</p>
        <label class="mt-5 block text-sm text-dim">Guardar en
          <select v-model="target" class="field mt-1.5" @change="error = ''">
            <option :value="NEW">Una plantilla nueva</option>
            <optgroup v-if="templates.length" label="Reemplazar una existente">
              <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.name }}</option>
            </optgroup>
          </select>
        </label>
        <label v-if="target === NEW" class="mt-4 block text-sm text-dim">Nombre
          <input v-model="name" type="text" maxlength="60" autocomplete="off" autofocus class="field mt-1.5" :aria-invalid="!!error && !name.trim()" aria-describedby="save-template-error" @input="error = ''">
        </label>
        <p id="save-template-error" role="alert" class="text-error" :class="{ 'mt-3': error }">{{ error }}</p>
        <div class="mt-6 flex justify-end gap-2.5">
          <button type="button" class="button" @click="dialog!.close()">Cancelar</button>
          <button type="submit" class="button button-main" :disabled="busy">{{ busy ? 'Guardando…' : target === NEW ? 'Guardar' : 'Reemplazar' }}</button>
        </div>
      </form>
    </dialog>
  </section>
</template>
