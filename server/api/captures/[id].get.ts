import sharp from 'sharp'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id') ?? ''
  const file = /^[a-z0-9-]+$/.test(id) ? await useFiles().read(`captures/${id}.png`) : null
  if (!file) throw createError({ statusCode: 404, message: 'Imagen no encontrada' })
  // Con ?small, una versión ligera para las miniaturas de recientes
  const small = 'small' in getQuery(event)
  setHeaders(event, { 'content-type': small ? 'image/webp' : 'image/png', 'cache-control': 'private, max-age=31536000, immutable' })
  return small ? sharp(file).resize({ width: 800, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer() : file
})
