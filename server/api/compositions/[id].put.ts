import { documentSchema } from '~~/shared/composition'

export default defineEventHandler(async (event) => {
  const { data } = await readValidatedBody(event, documentSchema.safeParse)
  if (!data) throw createError({ statusCode: 400, message: 'La composición no es válida.' })
  if (!useStore().update(getRouterParam(event, 'id') ?? '', data)) throw createError({ statusCode: 404, message: 'Esta composición se borró.' })
  return sendNoContent(event)
})
