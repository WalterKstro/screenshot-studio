export default defineEventHandler(async (event) => {
  restoring(getRouterParam(event, 'id'))
  await discardRestoring()
  return sendNoContent(event)
})
