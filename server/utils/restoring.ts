import { randomUUID } from 'node:crypto'
import { appendFile, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// El respaldo que se está subiendo. Uno a la vez: empezar otro descarta el anterior
let current: { id: string, folder: string, path: string, checked: boolean } | undefined

export async function discardRestoring() {
  const old = current
  current = undefined
  if (old) await rm(old.folder, { recursive: true, force: true })
}

export async function startRestoring() {
  await discardRestoring()
  const folder = await mkdtemp(join(tmpdir(), 'respaldo-'))
  current = { id: randomUUID(), folder, path: join(folder, 'respaldo.zip'), checked: false }
  await writeFile(current.path, '', { mode: 0o600 })
  return current.id
}

/** El que se está subiendo, si es ese. */
export function restoring(id: string | undefined) {
  if (!current || current.id !== id) throw createError({ statusCode: 404, message: 'Se empezó a restaurar otro respaldo. Vuelve a elegir el archivo.' })
  return current
}

/** Añade una parte. `at` es por dónde va: así una repetida o perdida no lo estropea sin avisar. */
export async function addPart(id: string | undefined, at: number, part: Buffer) {
  const { path } = restoring(id)
  if ((await stat(path)).size !== at) throw createError({ statusCode: 409, message: 'El respaldo no se subió completo. Inténtalo de nuevo.' })
  await appendFile(path, part)
}
