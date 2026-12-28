import * as z from 'zod'
import { MAX_BACKUP_BYTES, PART_BYTES } from '~~/shared/backup'

const query = z.object({ at: z.coerce.number().int().min(0).max(MAX_BACKUP_BYTES) })

export default defineEventHandler(async (event) => {
  const { data } = await getValidatedQuery(event, query.safeParse)
  const part = await readRawBody(event, false)
  if (!data || !part?.length || part.length > PART_BYTES) throw createError({ statusCode: 400, message: 'El respaldo no se subió completo. Inténtalo de nuevo.' })
  await addPart(getRouterParam(event, 'id'), data.at, part)
  return sendNoContent(event)
})
