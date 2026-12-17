import type { CompositionStore } from './database'
import type { FileStorage } from './storage'

const UNUSED_FOR = 24 * 3_600_000

/**
 * Borra las imágenes que ninguna Composición usa desde hace 24 horas y devuelve cuántas fueron.
 * Las que sí se usan se marcan con la fecha de hoy: así el plazo cuenta desde que dejan de usarse.
 */
export async function cleanUp(files: FileStorage, store: Pick<CompositionStore, 'usedImages'>, now = Date.now()) {
  const images = await files.list('captures')
  // Después de listar: una imagen guardada entretanto no puede faltar aquí. Si falla, no se borra nada
  const used = store.usedImages()
  let removed = 0
  for (const { key, date } of images) {
    if (used.has(key.slice('captures/'.length, -'.png'.length))) await files.mark(key, now)
    else if (now - date > UNUSED_FOR) {
      await files.remove(key)
      removed++
    }
  }
  return removed
}
