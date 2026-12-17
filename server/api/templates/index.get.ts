import { allowFrames } from '~~/shared/composition'
import { allTemplates, type ListedTemplate } from '~~/shared/templates'

export default defineEventHandler((event): ListedTemplate[] => {
  const { realisticFrames } = useRuntimeConfig(event).public
  return allTemplates(useStore().listTemplates()).map(t => ({ ...t, template: allowFrames(t.template, realisticFrames) }))
})
