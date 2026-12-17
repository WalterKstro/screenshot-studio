import { mkdtemp } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SqliteStore } from '../server/utils/database'
import { allTemplates, includedTemplates, toTemplate, type Template } from '../shared/templates'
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

describe('plantillas', () => {
  const template: Template = toTemplate(documentExample())
  const named = (id: string) => allTemplates(store.listTemplates()).find(t => t.id === id)

  it('empieza con las seis incluidas, sin cambios', () => {
    const all = allTemplates(store.listTemplates())
    expect(all).toHaveLength(6)
    expect(all.every(t => t.included && !t.changed)).toBe(true)
  })

  it('funciona con una base creada antes de que hubiera Plantillas', () => {
    const id = store.create(documentExample())
    new DatabaseSync(path).exec('DROP TABLE templates')
    const reopened = new SqliteStore(path)
    expect(reopened.listTemplates()).toEqual([])
    expect(reopened.get(id)).toEqual(documentExample())
  })

  it('guarda las del usuario aparte, también tras reiniciar', () => {
    store.putTemplate({ id: 'mia', name: 'La mía', template })
    expect(allTemplates(new SqliteStore(path).listTemplates()).at(-1)).toEqual({ id: 'mia', name: 'La mía', template, included: false, changed: false })
  })

  it('una incluida se puede cambiar y restaurar', () => {
    const { id, name, template: original } = includedTemplates[0]!
    store.putTemplate({ id, name, template })
    expect(named(id)).toMatchObject({ included: true, changed: true, template })
    expect(allTemplates(store.listTemplates())).toHaveLength(6)
    store.removeTemplate(id)
    expect(named(id)).toMatchObject({ changed: false, template: original })
  })

  it('una guardada que ya no valida no rompe la lista', () => {
    const { id } = includedTemplates[0]!
    new DatabaseSync(path).prepare('INSERT INTO templates (id, name, document) VALUES (?, ?, ?)').run(id, 'x', '{}')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(named(id)).toMatchObject({ changed: false })
    log.mockRestore()
  })

  it('cambiar o borrar una Plantilla no altera las Composiciones', () => {
    const document = documentExample()
    const id = store.create(document)
    store.putTemplate({ id: 'mia', name: 'La mía', template })
    store.removeTemplate('mia')
    expect(store.get(id)).toEqual(document)
  })

  it('la imagen de Fondo de una Plantilla cuenta como usada', () => {
    store.putTemplate({ id: 'mia', name: 'La mía', template: { ...template, background: { type: 'image', id: IMAGES.background } } })
    expect(store.usedImages()).toEqual(new Set([IMAGES.background]))
  })
})
