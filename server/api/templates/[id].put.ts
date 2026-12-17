import { allTemplates, templateSchema } from '~~/shared/templates'

export default defineEventHandler(async (event) => {
  const { data } = await readValidatedBody(event, templateSchema.safeParse)
  if (!data) throw createError({ statusCode: 400, message: 'La plantilla no es válida.' })
  const store = useStore()
  const current = allTemplates(store.listTemplates()).find(t => t.id === getRouterParam(event, 'id'))
  if (!current) throw createError({ statusCode: 404, message: 'Esa plantilla se borró.' })
  store.putTemplate({ id: current.id, name: current.name, template: data })
  return sendNoContent(event)
})
