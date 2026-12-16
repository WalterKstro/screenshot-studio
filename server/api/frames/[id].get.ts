export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id') ?? ''
  const file = useRuntimeConfig(event).public.realisticFrames && /^[a-z0-9-]+$/.test(id) ? await useFiles().read(`frames/${id}.png`) : null
  if (!file) throw createError({ statusCode: 404, message: 'Imagen no encontrada' })
  setHeaders(event, { 'content-type': 'image/png', 'cache-control': 'private, max-age=31536000, immutable' })
  return file
})
