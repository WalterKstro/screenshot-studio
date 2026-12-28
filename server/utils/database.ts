import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { documentSchema, type CompositionDocument, type SavedComposition } from '~~/shared/composition'
import { templateSchema, type StoredTemplate, type Template } from '~~/shared/templates'

/** Único acceso a las Composiciones y Plantillas guardadas (ADR 0003). Para usar otra base de datos, basta otra implementación. */
export interface DataStore {
  /** Primero la que cambió más recientemente */
  list(): SavedComposition[]
  get(id: string): CompositionDocument | null
  create(document: CompositionDocument): string
  /** false si no existe: guardar una Composición borrada no la revive */
  update(id: string, document: CompositionDocument): boolean
  remove(id: string): boolean
  /** Plantillas del usuario y cambios a las incluidas, en el orden en que se crearon */
  listTemplates(): StoredTemplate[]
  /** Crea la Plantilla o, si ya existe, la cambia */
  putTemplate(template: StoredTemplate): void
  removeTemplate(id: string): void
  /** Cambia todo lo guardado por esto, de una sola vez: si algo falla, no cambia nada */
  replaceAll(content: { compositions: SavedComposition[], templates: StoredTemplate[] }): void
  /** Identificadores de todas las imágenes que usa alguna Composición o Plantilla */
  usedImages(): Set<string>
}

type Row = { id: string, document: string, updated_at: number }
type TemplateRow = { id: string, name: string, document: string }
const UUID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g

/** Cada Composición y cada Plantilla es un documento JSON completo, no un conjunto de tablas. */
export class SqliteStore implements DataStore {
  private db: DatabaseSync

  constructor(path: string) {
    mkdirSync(dirname(path), { recursive: true })
    this.db = new DatabaseSync(path)
    this.db.exec('CREATE TABLE IF NOT EXISTS compositions (id TEXT PRIMARY KEY, document TEXT NOT NULL, updated_at INTEGER NOT NULL) STRICT')
    this.db.exec('CREATE TABLE IF NOT EXISTS templates (id TEXT PRIMARY KEY, name TEXT NOT NULL, document TEXT NOT NULL) STRICT')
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

  listTemplates() {
    const rows = this.db.prepare('SELECT * FROM templates ORDER BY rowid').all() as TemplateRow[]
    return rows.flatMap(({ id, name, document }) => {
      const { data, error } = templateSchema.safeParse(JSON.parse(document))
      if (error) console.error(`La Plantilla ${id} no se puede leer`, error.message)
      return data ? [{ id, name, template: data }] : []
    })
  }

  putTemplate({ id, name, template }: { id: string, name: string, template: Template }) {
    this.db.prepare('INSERT INTO templates (id, name, document) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, document = excluded.document')
      .run(id, name, JSON.stringify(template))
  }

  removeTemplate(id: string) {
    this.db.prepare('DELETE FROM templates WHERE id = ?').run(id)
  }

  replaceAll({ compositions, templates }: { compositions: SavedComposition[], templates: StoredTemplate[] }) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      this.db.exec('DELETE FROM compositions; DELETE FROM templates')
      const insert = this.db.prepare('INSERT INTO compositions (id, document, updated_at) VALUES (?, ?, ?)')
      for (const { id, document, updatedAt } of compositions) insert.run(id, JSON.stringify(document), updatedAt)
      for (const template of templates) this.putTemplate(template)
      this.db.exec('COMMIT')
    }
    catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  usedImages() {
    // Se busca en el texto, sin validar: ante la duda, una imagen cuenta como usada
    const rows = this.db.prepare('SELECT document FROM compositions UNION ALL SELECT document FROM templates').all() as { document: string }[]
    return new Set(rows.flatMap(row => row.document.match(UUID) ?? []))
  }
}

let store: DataStore | undefined
export const useStore = () => store ??= new SqliteStore(join(useRuntimeConfig().dataDir, 'studio.db'))
