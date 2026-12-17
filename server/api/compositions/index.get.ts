import { allowFrames, type SavedComposition } from '~~/shared/composition'

export default defineEventHandler((event): SavedComposition[] => {
  const { realisticFrames } = useRuntimeConfig(event).public
  return useStore().list().map(c => ({ ...c, document: allowFrames(c.document, realisticFrames) }))
})
