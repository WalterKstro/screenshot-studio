import * as z from 'zod'
import { hiddenSchema, MAX_HIDDEN } from '~~/shared/composition'
import { viewportIds, viewports } from '~~/shared/frames'
import { normalizeUrl } from '~~/shared/url'

const body = z.object({
  url: z.string().max(2000),
  viewport: z.enum(viewportIds),
  scroll: z.number().int().min(0).max(50_000).default(0),
  wait: z.number().min(0).max(15).default(0),
  hidden: z.array(hiddenSchema).max(MAX_HIDDEN).default([]),
  hideAt: z.object({ x: z.number().min(0), y: z.number().min(0) }).optional(),
}).refine(({ viewport, hideAt }) => !hideAt || (hideAt.x < viewports[viewport].width && hideAt.y < viewports[viewport].height))

export default defineEventHandler(async (event) => {
  const { data } = await readValidatedBody(event, body.safeParse)
  const url = data && normalizeUrl(data.url)
  if (!url) throw createError({ statusCode: 400, message: 'Esa dirección no es válida. Escribe algo como ejemplo.com' })
  try {
    await resolvePublic(new URL(url).hostname)
    return await captureSite(url, data.viewport, data)
  }
  catch (error) {
    if (error instanceof BlockedHostError) throw createError({ statusCode: 400, message: 'Esa dirección es de una red privada. Solo se pueden capturar sitios públicos en internet.' })
    if (error instanceof UnknownHostError) throw createError({ statusCode: 400, message: 'No existe ningún sitio en esa dirección. Revisa que esté bien escrita.' })
    if (error instanceof DeadlineError) throw createError({ statusCode: 504, message: 'El sitio tardó demasiado en cargar. Inténtalo de nuevo.' })
    if (error instanceof NothingToHideError) throw createError({ statusCode: 422, message: error.message })
    if (error instanceof CaptureError) throw createError({ statusCode: 502, message: error.message })
    console.error('Error al capturar', error)
    throw createError({ statusCode: 500, message: 'La captura falló por un problema del servidor. Inténtalo de nuevo.' })
  }
})
