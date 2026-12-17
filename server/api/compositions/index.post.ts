import { documentSchema } from '~~/shared/composition'

export default defineEventHandler(async (event) => {
  const { data } = await readValidatedBody(event, documentSchema.safeParse)
  if (!data) throw createError({ statusCode: 400, message: 'La composición no es válida.' })
  return { id: useStore().create(data) }
})
