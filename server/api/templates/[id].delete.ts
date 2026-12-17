// Borra una Plantilla del usuario. En una incluida borra sus cambios: la restaura
export default defineEventHandler((event) => {
  useStore().removeTemplate(getRouterParam(event, 'id') ?? '')
  return sendNoContent(event)
})
