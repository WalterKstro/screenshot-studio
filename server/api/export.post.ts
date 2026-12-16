import { exportSchema } from '~~/shared/composition'

export default defineEventHandler(async (event) => {
  const { data } = await readValidatedBody(event, exportSchema.safeParse)
  if (!data) throw createError({ statusCode: 400, message: 'La composición no es válida.' })
  try {
    const image = await exportComposition(data.composition, data.format, data.scale)
    setHeaders(event, { 'content-type': `image/${data.format}`, 'cache-control': 'no-store' })
    return image
  }
  catch (error) {
    console.error('Error al exportar', error)
    throw createError({ statusCode: 500, message: 'No se pudo generar la imagen. Inténtalo de nuevo.' })
  }
})
