import * as z from 'zod'
import { documentSchema } from './composition'
import { templateName, templateSchema } from './templates'

/** 2: los Elementos ocultos tienen nombre */
export const BACKUP_VERSION = 2
/** Un respaldo se sube por partes de este tamaño: el servidor no tiene que recibirlo entero de una vez */
export const PART_BYTES = 16_000_000
export const MAX_BACKUP_BYTES = 4_000_000_000

const date = z.number().int().min(0)

/** Lo que hay en respaldo.json. */
export const backupSchema = z.object({
  format: z.literal('screenshot-studio'),
  version: z.number().int().min(1).max(BACKUP_VERSION),
  date,
  compositions: z.array(z.object({ id: z.uuid(), updatedAt: date, document: documentSchema })),
  templates: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,60}$/), name: templateName, template: templateSchema })),
  /** Imágenes que ya faltaban al hacerlo */
  missing: z.array(z.uuid()),
})
export type Backup = z.infer<typeof backupSchema>
/** Lo que se sabe de un respaldo ya revisado, antes de restaurarlo */
export type BackupSummary = { date: number, compositions: number, templates: number, images: number }

const UUID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g

/** Imágenes que usan estas Composiciones y Plantillas. */
export function imagesIn({ compositions, templates }: Pick<Backup, 'compositions' | 'templates'>) {
  const documents = JSON.stringify([compositions.map(c => c.document), templates.map(t => t.template)])
  return new Set(documents.match(UUID) ?? [])
}
