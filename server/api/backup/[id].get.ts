import type { BackupSummary } from '~~/shared/backup'

// Revisa el archivo entero antes de ofrecer restaurarlo
export default defineEventHandler(async (event): Promise<BackupSummary> => {
  const upload = restoring(getRouterParam(event, 'id'))
  try {
    const summary = await checkBackup(upload.path)
    upload.checked = true
    return summary
  }
  catch (error) {
    await discardRestoring()
    if (error instanceof BackupError) throw createError({ statusCode: 422, message: error.message })
    throw error
  }
})
