import { mkdtemp } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'
import { SqliteStore } from '../server/utils/database'
import { documentExample, IMAGES } from './example'

let path: string
let store: SqliteStore
beforeEach(async () => {
  path = join(await mkdtemp(join(tmpdir(), 'studio-')), 'nueva', 'studio.db')
  store = new SqliteStore(path)
})

it('guarda una Composición y la devuelve igual, también tras reiniciar', () => {
  const document = documentExample()
  const id = store.create(document)
  expect(store.get(id)).toEqual(document)
  expect(new SqliteStore(path).get(id)).toEqual(document)
})

it('devuelve null si no existe', () => {
  expect(store.get('no-existe')).toBeNull()
})

it('lista primero la que cambió más recientemente', () => {
  const a = store.create(documentExample(), 1000)
  const b = store.create(documentExample(), 2000)
  expect(store.list().map(c => c.id)).toEqual([b, a])
  store.update(a, documentExample(), 3000)
  expect(store.list().map(c => [c.id, c.updatedAt])).toEqual([[a, 3000], [b, 2000]])
})

it('guardar una Composición borrada no la revive', () => {
  const id = store.create(documentExample())
  expect(store.update(id, documentExample())).toBe(true)
  expect(store.remove(id)).toBe(true)
  expect(store.update(id, documentExample())).toBe(false)
  expect(store.get(id)).toBeNull()
  expect(store.remove(id)).toBe(false)
})

it('conoce todas las imágenes en uso: Capturas, Imágenes propias y Fondos', () => {
  store.create(documentExample())
  expect(store.usedImages()).toEqual(new Set(Object.values(IMAGES)))
})

it('un documento que ya no valida no rompe la lista ni pierde sus imágenes', () => {
  const good = store.create(documentExample())
  const db = new DatabaseSync(path)
  const old = '99999999-9999-4999-8999-999999999999'
  db.prepare('INSERT INTO compositions (id, document, updated_at) VALUES (?, ?, ?)').run('vieja', JSON.stringify({ formato: 'antiguo', imagen: old }), 1)
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(store.list().map(c => c.id)).toEqual([good])
  expect(store.get('vieja')).toBeNull()
  expect(store.usedImages()).toContain(old)
  log.mockRestore()
})
