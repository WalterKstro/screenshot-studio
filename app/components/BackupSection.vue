<script setup lang="ts">
import { MAX_BACKUP_BYTES, PART_BYTES, type BackupSummary } from '~~/shared/backup'

const { compositions } = defineProps<{ compositions: number }>()
const emit = defineEmits<{ restored: [] }>()

const { reset } = useStudio()

const busy = ref('')
const error = ref('')
const done = ref('')
const summary = ref<BackupSummary>()
const dialog = useTemplateRef('dialog')

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const contents = ({ compositions, templates }: BackupSummary) =>
  `${count(compositions, 'composición', 'composiciones')} y ${count(templates, 'plantilla tuya o cambiada', 'plantillas tuyas o cambiadas')}`

async function restore(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  error.value = ''
  done.value = ''
  if (file.size > MAX_BACKUP_BYTES) {
    error.value = 'Ese archivo es demasiado grande para ser un respaldo.'
    return
  }
  try {
    busy.value = 'Subiendo…'
    const { id } = await $fetch<{ id: string }>('/api/backup', { method: 'POST' })
    const url = `/api/backup/${id}`
    for (let at = 0; at < file.size; at += PART_BYTES) {
      if (file.size > PART_BYTES) busy.value = `Subiendo… ${Math.round(at / file.size * 100)} %`
      await $fetch(url, { method: 'PUT', query: { at }, body: file.slice(at, at + PART_BYTES), headers: { 'content-type': 'application/octet-stream' } })
    }
    busy.value = 'Revisando…'
    summary.value = await $fetch<BackupSummary>(url)
    if (!await dialog.value!.ask('')) {
      // Si no se puede descartar ahora, lo hará el siguiente
      await $fetch(url, { method: 'DELETE' }).catch(() => {})
      return
    }
    busy.value = 'Restaurando…'
    await $fetch(url, { method: 'POST' })
    done.value = `Listo: ${contents(summary.value)}.`
    // Lo que estuviera abierto era de antes
    reset()
    emit('restored')
  }
  catch (e) { error.value = explainError(e) }
  finally { busy.value = '' }
}
</script>

<template>
  <section aria-labelledby="backup-title" class="border-t border-line pt-5 text-sm">
    <div class="flex flex-wrap items-center gap-x-5 gap-y-1">
      <h2 id="backup-title" class="font-semibold">Respaldo</h2>
      <p class="mr-auto text-dim">Todo lo guardado en un archivo ZIP, para tenerlo aparte o pasarlo a otra instalación.</p>
      <a href="/api/backup" download class="text-button inline-flex items-center">Descargar respaldo</a>
      <label class="text-button inline-flex items-center rounded has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink" :class="{ 'opacity-50': busy }">
        <input type="file" accept=".zip,application/zip" class="sr-only" :disabled="!!busy" @change="restore">
        Restaurar respaldo
      </label>
    </div>
    <p role="status" class="text-dim" :class="{ 'mt-2': busy || done }">{{ busy || done }}</p>
    <p role="alert" class="text-error" :class="{ 'mt-2': error }">{{ error }}</p>

    <ConfirmDialog ref="dialog" title="¿Restaurar este respaldo?" action="Reemplazar todo">
      <template v-if="summary">
        Es del <NuxtTime :datetime="summary.date" locale="es" day="numeric" month="long" year="numeric" hour="2-digit" minute="2-digit" class="text-ink" /> y tiene {{ contents(summary) }}.
        {{ compositions ? `Reemplazará todo lo que hay ahora, incluidas tus ${count(compositions, 'composición', 'composiciones')}.` : 'Reemplazará también tus plantillas.' }} No se puede deshacer.
      </template>
    </ConfirmDialog>
  </section>
</template>
