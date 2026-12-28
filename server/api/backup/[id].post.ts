// Reemplaza todo lo guardado por el respaldo, que ya se revisó
export default defineEventHandler(async (event) => {
  const upload = restoring(getRouterParam(event, 'id'))
  if (!upload.checked) throw createError({ statusCode: 409, message: 'El respaldo aún no se ha revisado.' })
  try { await restoreBackup(upload.path, useFiles(), useStore()) }
  catch (error) {
    console.error('No se pudo restaurar el respaldo', error)
    throw createError({ statusCode: 500, message: 'No se pudo restaurar el respaldo. Lo que tenías sigue igual.' })
  }
  finally { await discardRestoring() }
  return sendNoContent(event)
})
