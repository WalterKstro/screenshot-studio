export default defineEventHandler((event) => {
  // Si ya no existe, el resultado es el que se pedía
  useStore().remove(getRouterParam(event, 'id') ?? '')
  return sendNoContent(event)
})
