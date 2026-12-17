import { randomUUID } from 'node:crypto'
import * as z from 'zod'
import { templateName, templateSchema } from '~~/shared/templates'

const body = z.object({ name: templateName, template: templateSchema })

export default defineEventHandler(async (event) => {
  const { data } = await readValidatedBody(event, body.safeParse)
  if (!data) throw createError({ statusCode: 400, message: 'La plantilla no es válida.' })
  const id = randomUUID()
  useStore().putTemplate({ id, ...data })
  return { id }
})
