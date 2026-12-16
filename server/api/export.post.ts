import { compositionSchema } from '~~/shared/composition'

export default defineEventHandler(async (event) => {
  const { data } = await readValidatedBody(event, compositionSchema.safeParse)
  if (!data) throw createError({ statusCode: 400, message: 'La composición no es válida.' })
  try {
    const png = await exportComposition(data)
    setHeaders(event, { 'content-type': 'image/png', 'cache-control': 'no-store' })
    return png
  }
  catch (error) {
    console.error('Error al exportar', error)
    throw createError({ statusCode: 500, message: 'No se pudo generar la imagen. Inténtalo de nuevo.' })
  }
})
