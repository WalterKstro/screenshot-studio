import { allowFrames } from '~~/shared/composition'

export default defineEventHandler((event) => {
  const document = useStore().get(getRouterParam(event, 'id') ?? '')
  if (!document) throw createError({ statusCode: 404, message: 'Esa composición ya no existe.' })
  return allowFrames(document, useRuntimeConfig(event).public.realisticFrames)
})
