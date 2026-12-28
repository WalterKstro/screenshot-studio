<script setup lang="ts">
const message = ref('')
</script>

<template>
  <section aria-labelledby="template-title" class="space-y-2">
    <h2 id="template-title" class="mb-2.5 font-semibold">Plantilla</h2>
    <ChangeTemplate @applied="(name) => { message = `Se aplicó «${name}».` }" />
    <p role="status" class="text-sm break-words text-dim">{{ message }}</p>
    <SaveTemplate />
  </section>
</template>
