// Empieza a restaurar: después llegan las partes del archivo, se revisa y se confirma
export default defineEventHandler(async () => ({ id: await startRestoring() }))
