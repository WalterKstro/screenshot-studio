<script setup lang="ts">
defineProps<{ title: string, action: string }>()

const dialog = useTemplateRef('dialog')
const titleId = useId()
const subject = ref('')
let answer: ((yes: boolean) => void) | undefined

/** Pregunta y espera la respuesta. Escape y Cancelar son un no. */
function ask(about: string) {
  subject.value = about
  dialog.value!.returnValue = ''
  dialog.value!.showModal()
  return new Promise<boolean>((resolve) => { answer = resolve })
}
defineExpose({ ask })
</script>

<template>
  <dialog ref="dialog" :aria-labelledby="titleId" class="dialog" @close="answer?.(dialog!.returnValue === 'yes')">
    <h2 :id="titleId" class="text-lg font-semibold">{{ title }}</h2>
    <p class="mt-2 text-dim"><slot :subject="subject" /></p>
    <div class="mt-6 flex justify-end gap-2.5">
      <button type="button" class="button" autofocus @click="dialog!.close()">Cancelar</button>
      <button type="button" class="button button-main" @click="dialog!.close('yes')">{{ action }}</button>
    </div>
  </dialog>
</template>
