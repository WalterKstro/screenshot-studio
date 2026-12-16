<script setup lang="ts">
import type { Composition } from '~~/shared/composition'

// Solo la abre el Chromium del servidor, con un permiso de un solo uso (server/utils/export.ts)
const composition = useRequestEvent()?.context.composition as Composition | undefined
if (!composition) throw createError({ statusCode: 404, message: 'Página no encontrada' })

// Con Fondo transparente no debe quedar el gris de la app detrás
useHead({ htmlAttrs: { style: 'background: transparent; color-scheme: light' } })
</script>

<template>
  <div style="--u: 1px">
    <CompositionView :composition="composition!" :factor="4" />
  </div>
</template>
