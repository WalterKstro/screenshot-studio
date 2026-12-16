<script setup lang="ts">
// Hora, señal y batería. Las medidas van en píxeles CSS del dispositivo.
const { light, phone, unit } = defineProps<{ light: boolean, phone: boolean, unit: (n: number) => string }>()
const style = computed(() => ({
  color: light ? '#fff' : '#000',
  fontSize: unit(phone ? 17 : 13),
  paddingInline: unit(phone ? 34 : 22),
}))
</script>

<template>
  <div class="absolute inset-0 flex items-center justify-between leading-none font-semibold" :style="style">
    <span :style="{ paddingLeft: unit(phone ? 18 : 0) }">9:41</span>
    <svg viewBox="0 0 78 14" fill="currentColor" aria-hidden="true" :style="{ width: unit(phone ? 78 : 62) }">
      <path d="M0 9.5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1zM5 7a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM10 4.500a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1zM15 2a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1z" />
      <path d="M33.500 10.200l2.100 2.200a.6.6 0 0 1 0 .8h-4.200a.6.6 0 0 1 0-.8zM29.300 8.200a6 6 0 0 1 8.400 0l-1.500 1.600a3.800 3.800 0 0 0-5.400 0zM26 4.900a10.600 10.600 0 0 1 15 0l-1.500 1.600a8.400 8.400 0 0 0-12 0z" />
      <rect x="49.500" y="1.500" width="23" height="11" rx="3.500" fill="none" stroke="currentColor" stroke-opacity="0.45" />
      <rect x="51" y="3" width="20" height="8" rx="2.200" />
      <path d="M74 5v4a2.200 2.200 0 0 0 0-4z" fill-opacity="0.5" />
    </svg>
  </div>
</template>
