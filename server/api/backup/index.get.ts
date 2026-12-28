// Descarga un respaldo con todo lo guardado
export default defineEventHandler(async (event) => {
  const zip = await createBackup(useFiles(), useStore())
  setHeaders(event, {
    'content-type': 'application/zip',
    'content-disposition': `attachment; filename="screenshot-studio-${new Date().toISOString().slice(0, 10)}.zip"`,
    'cache-control': 'no-store',
  })
  return sendStream(event, zip)
})
