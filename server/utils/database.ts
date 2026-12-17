import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { documentSchema, type CompositionDocument, type SavedComposition } from '~~/shared/composition'

/** Único acceso a las Composiciones guardadas (ADR 0003). Para usar otra base de datos, basta otra implementación. */
export interface CompositionStore {
  /** Primero la que cambió más recientemente */
  list(): SavedComposition[]
  get(id: string): CompositionDocument | null
  create(document: CompositionDocument): string
  /** false si no existe: guardar una Composición borrada no la revive */
  update(id: string, document: CompositionDocument): boolean
  remove(id: string): boolean
  /** Identificadores de todas las imágenes que usa alguna Composición */
  usedImages(): Set<string>
}

type Row = { id: string, document: string, updated_at: number }
const UUID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g

/** Cada Composición es un documento JSON completo, no un conjunto de tablas. */
export class SqliteStore implements CompositionStore {
  private db: DatabaseSync

  constructor(path: string) {
    mkdirSync(dirname(path), { recursive: true })
    this.db = new DatabaseSync(path)
    this.db.exec('CREATE TABLE IF NOT EXISTS compositions (id TEXT PRIMARY KEY, document TEXT NOT NULL, updated_at INTEGER NOT NULL) STRICT')
  }

  private parse({ id, document }: Row) {
    const { data, error } = documentSchema.safeParse(JSON.parse(document))
    if (error) console.error(`La Composición ${id} no se puede leer`, error.message)
    return data ?? null
  }

  list() {
    const rows = this.db.prepare('SELECT * FROM compositions ORDER BY updated_at DESC').all() as Row[]
    return rows.flatMap((row) => {
      const document = this.parse(row)
      return document ? [{ id: row.id, updatedAt: row.updated_at, document }] : []
    })
  }

  get(id: string) {
    const row = this.db.prepare('SELECT * FROM compositions WHERE id = ?').get(id) as Row | undefined
    return row ? this.parse(row) : null
  }

  create(document: CompositionDocument, now = Date.now()) {
    const id = randomUUID()
    this.db.prepare('INSERT INTO compositions (id, document, updated_at) VALUES (?, ?, ?)').run(id, JSON.stringify(document), now)
    return id
  }

  update(id: string, document: CompositionDocument, now = Date.now()) {
    return Number(this.db.prepare('UPDATE compositions SET document = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(document), now, id).changes) > 0
  }

  remove(id: string) {
    return Number(this.db.prepare('DELETE FROM compositions WHERE id = ?').run(id).changes) > 0
  }

  usedImages() {
    // Se busca en el texto, sin validar: ante la duda, una imagen cuenta como usada
    const rows = this.db.prepare('SELECT * FROM compositions').all() as Row[]
    return new Set(rows.flatMap(row => row.document.match(UUID) ?? []))
  }
}

let store: CompositionStore | undefined
export const useStore = () => store ??= new SqliteStore(join(useRuntimeConfig().dataDir, 'studio.db'))
