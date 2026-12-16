import sharp from 'sharp'

const MAX_BYTES = 25_000_000
const ACCEPTED = ['png', 'jpeg', 'webp', 'heif']

export default defineEventHandler(async (event) => {
  const tooBig = () => createError({ statusCode: 413, message: 'La imagen pesa más de 25 MB. Usa una más ligera.' })
  if (Number(getRequestHeader(event, 'content-length') ?? 0) > MAX_BYTES) throw tooBig()
  const body = await readRawBody(event, false)
  if (!body?.length) throw createError({ statusCode: 400, message: 'No llegó ninguna imagen. Inténtalo de nuevo.' })
  if (body.length > MAX_BYTES) throw tooBig()
  let png: Buffer
  try {
    const image = sharp(body, { limitInputPixels: 80_000_000 })
    if (!ACCEPTED.includes((await image.metadata()).format)) throw new Error('formato')
    // Se vuelve a codificar: se guarda solo la imagen, sin metadatos ni contenido oculto
    png = await image.rotate().resize(4480, 4480, { fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  }
  catch {
    throw createError({ statusCode: 400, message: 'No se pudo leer la imagen. Usa un archivo PNG, JPG, WebP o AVIF.' })
  }
  return storeCapture(png)
})
