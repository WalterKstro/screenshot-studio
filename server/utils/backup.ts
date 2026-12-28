import { Readable } from 'node:stream'
import { buffer } from 'node:stream/consumers'
import { crc32 } from 'node:zlib'
import sharp from 'sharp'
import { openPromise, type Entry, type ZipFile as OpenZip } from 'yauzl'
import { ZipFile } from 'yazl'
import { BACKUP_VERSION, backupSchema, imagesIn, type Backup, type BackupSummary } from '~~/shared/backup'
import type { DataStore } from './database'
import type { FileStorage } from './storage'

/** El archivo no se puede restaurar. El mensaje es para la persona. */
export class BackupError extends Error {}

const DOCUMENTS = 'respaldo.json'
const imageName = (id: string) => `imagenes/${id}.png`
const LIMITS = { documents: 100_000_000, image: 150_000_000 }
const DAMAGED = 'El respaldo está dañado o incompleto. No se cambió nada.'

/** Un ZIP con todo lo guardado. Las imágenes se leen de una en una, conforme se descarga. */
export async function createBackup(files: FileStorage, store: Pick<DataStore, 'list' | 'listTemplates'>, now = Date.now()): Promise<Readable> {
  const compositions = store.list()
  const templates = store.listTemplates()
  const stored = new Set((await files.list('captures')).map(f => f.key))
  const isStored = (id: string) => stored.has(`captures/${id}.png`)
  const images = [...imagesIn({ compositions, templates })]
  const backup: Backup = { format: 'screenshot-studio', version: BACKUP_VERSION, date: now, compositions, templates, missing: images.filter(id => !isStored(id)) }

  const zip = new ZipFile()
  const output = zip.outputStream as Readable
  zip.on('error', error => output.destroy(error as Error))
  zip.addBuffer(Buffer.from(JSON.stringify(backup, null, 2)), DOCUMENTS)
  for (const id of images.filter(isStored)) {
    // Un PNG ya va comprimido
    zip.addReadStreamLazy(imageName(id), { compress: false }, (done) => {
      files.read(`captures/${id}.png`).then((image) => {
        if (!image) throw new Error(`Falta la imagen ${id}`)
        done(null, Readable.from([image]))
      }).catch(error => done(error, Readable.from([])))
    })
  }
  zip.end()
  return output
}

async function readEntry(zip: OpenZip, entry: Entry, limit: number) {
  if (entry.uncompressedSize > limit) throw new BackupError(DAMAGED)
  const data = await buffer(await zip.openReadStreamPromise(entry))
  if (crc32(data) !== entry.crc32) throw new BackupError(DAMAGED)
  return data
}

/** Abre un respaldo, hace algo con él y lo cierra. Todo lo que falle al leerlo es un BackupError. */
async function openBackup<T>(path: string, task: (backup: Backup, image: (id: string) => Promise<Buffer>) => Promise<T>) {
  const zip = await openPromise(path, { autoClose: false }).catch(() => { throw new BackupError('Ese archivo no es un respaldo de Screenshot Studio.') })
  try {
    const entries = new Map<string, Entry>()
    let folder: string | undefined
    try {
      for await (const entry of zip.eachEntry()) {
        entries.set(entry.fileName, entry)
        // Al descomprimirlo y volverlo a comprimir puede quedar todo dentro de una carpeta
        if (entry.fileName.endsWith(DOCUMENTS) && !entry.fileName.startsWith('__MACOSX/')) folder ??= entry.fileName.slice(0, -DOCUMENTS.length)
      }
    }
    catch { throw new BackupError(DAMAGED) }
    if (folder === undefined) throw new BackupError('Ese archivo no es un respaldo de Screenshot Studio.')

    let content: unknown
    try { content = JSON.parse((await readEntry(zip, entries.get(folder + DOCUMENTS)!, LIMITS.documents)).toString('utf8')) }
    catch { throw new BackupError(DAMAGED) }
    const { version } = (content ?? {}) as { version?: unknown }
    if (typeof version === 'number' && version > BACKUP_VERSION) throw new BackupError('Este respaldo se hizo con una versión más nueva de la app. Actualízala antes de restaurarlo.')
    const { data } = backupSchema.safeParse(content)
    if (!data) throw new BackupError(DAMAGED)

    return await task(data, async (id) => {
      const entry = entries.get(folder + imageName(id))
      if (!entry) throw new BackupError(DAMAGED)
      try { return await readEntry(zip, entry, LIMITS.image) }
      catch { throw new BackupError(DAMAGED) }
    })
  }
  finally { zip.close() }
}

const imagesToRestore = (backup: Backup) => [...imagesIn(backup)].filter(id => !backup.missing.includes(id))

/** Revisa el archivo entero, también cada imagen. No cambia nada. */
export const checkBackup = (path: string) => openBackup(path, async (backup, image): Promise<BackupSummary> => {
  const images = imagesToRestore(backup)
  for (const id of images) {
    const { format } = await sharp(await image(id)).metadata().catch(() => ({ format: undefined }))
    if (format !== 'png') throw new BackupError(DAMAGED)
  }
  return { date: backup.date, compositions: backup.compositions.length, templates: backup.templates.length, images: images.length }
})

/**
 * Reemplaza todo lo guardado. Primero las imágenes y al final los documentos, de una sola vez:
 * si algo falla antes, lo que había sigue intacto y las imágenes que sobren se borran solas.
 */
export const restoreBackup = (path: string, files: FileStorage, store: Pick<DataStore, 'replaceAll'>) => openBackup(path, async (backup, image) => {
  for (const id of imagesToRestore(backup)) await files.write(`captures/${id}.png`, await image(id))
  store.replaceAll(backup)
})
