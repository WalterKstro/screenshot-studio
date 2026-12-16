<script setup lang="ts">
const { name } = defineProps<{ name: string }>()
</script>

<template>
  <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" class="h-6 w-8">
    <rect v-if="name === 'none'" x="5" y="4" width="22" height="16" rx="1.500" stroke-dasharray="2.500 2.500" />
    <template v-else-if="name === 'browser'"><rect x="4" y="3.500" width="24" height="17" rx="2" /><path d="M4 8.500h24M7 6h.01M9.500 6h.01M12 6h.01" /></template>
    <template v-else-if="name === 'macbook-pro-14'"><rect x="6" y="4" width="20" height="13" rx="1.500" /><path d="M3 20h26" /></template>
    <template v-else-if="name === 'imac-24'"><rect x="5" y="2.500" width="22" height="14.500" rx="1.500" /><path d="M5 13.500h22M14 17l-.5 4.500h5L18 17M11.500 21.500h9" /></template>
    <rect v-else-if="name === 'ipad-pro-11'" x="5" y="4" width="22" height="16" rx="2.500" />
    <template v-else><rect x="10.500" y="2" width="11" height="20" rx="2.500" /><path d="M14.800 4.800h2.400" /></template>
  </svg>
</template>
