<script setup lang="ts">
const { befores, undoTemplate } = useStudio()
const change = useTemplateRef('change')
const message = ref('')

function undo() {
  undoTemplate()
  message.value = 'Se deshizo el cambio de plantilla.'
  // El botón desaparece con el último cambio: el foco no se puede quedar en él
  if (!befores.value.length) change.value!.focus()
}
</script>

<template>
  <section aria-labelledby="template-title" class="space-y-2">
    <h2 id="template-title" class="mb-2.5 font-semibold">Plantilla</h2>
    <ChangeTemplate ref="change" @applied="(name) => { message = `Se aplicó «${name}».` }" />
    <button v-if="befores.length" type="button" class="button button-small w-full" @click="undo">Deshacer cambio de plantilla</button>
    <p role="status" class="text-sm break-words text-dim">{{ message }}</p>
    <SaveTemplate />
  </section>
</template>
