import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import sharp from 'sharp'
import { beforeEach, describe, expect, it } from 'vitest'
import { ZipFile } from 'yazl'
import { BACKUP_VERSION } from '../shared/backup'
import { BackupError, checkBackup, createBackup, restoreBackup } from '../server/utils/backup'
import { SqliteStore } from '../server/utils/database'
import { DiskStorage } from '../server/utils/storage'
import { toTemplate } from '../shared/templates'
import { documentExample, IMAGES } from './example'

const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#2050e0' } }).png().toBuffer()

async function installation() {
  const root = await mkdtemp(join(tmpdir(), 'studio-'))
  return { root, files: new DiskStorage(root), store: new SqliteStore(join(root, 'studio.db')) }
}
type Installation = Awaited<ReturnType<typeof installation>>

let from: Installation
let to: Installation
let path: string
beforeEach(async () => {
  from = await installation()
  to = await installation()
  path = join(to.root, 'respaldo.zip')
  for (const id of Object.values(IMAGES)) await from.files.write(`captures/${id}.png`, png)
  await from.files.write('secrets/session', Buffer.from('secreto-de-sesion'))
  from.store.create(documentExample(), 1000)
  from.store.create(documentExample(), 2000)
  from.store.putTemplate({ id: 'laptop', name: 'Laptop', template: toTemplate(documentExample()) })
})
const save = async ({ files, store }: Installation, now?: number) => writeFile(path, await buffer(await createBackup(files, store, now)))

async function zipOf(contents: Record<string, Buffer | string>) {
  const zip = new ZipFile()
  for (const [name, content] of Object.entries(contents)) zip.addBuffer(Buffer.from(content), name)
  zip.end()
  await writeFile(path, await buffer(zip.outputStream))
}
const documents = (changes: object = {}) => JSON.stringify({
  format: 'screenshot-studio', version: 1, date: 1, templates: [], missing: [],
  compositions: from.store.list(), ...changes,
})
const allImages = (folder = '') => Object.fromEntries(Object.values(IMAGES).map(id => [`${folder}imagenes/${id}.png`, png]))

it('pasa todo a otra instalación, tal como estaba', async () => {
  await save(from, 5000)
  expect(await checkBackup(path)).toEqual({ date: 5000, compositions: 2, templates: 1, images: 3 })
  await restoreBackup(path, to.files, to.store)
  expect(to.store.list()).toEqual(from.store.list())
  expect(to.store.listTemplates()).toEqual(from.store.listTemplates())
  for (const id of Object.values(IMAGES)) expect(await to.files.read(`captures/${id}.png`)).toEqual(png)
})

it('reemplaza lo que había', async () => {
  await save(from)
  const old = to.store.create(documentExample())
  to.store.putTemplate({ id: 'vieja', name: 'Vieja', template: toTemplate(documentExample()) })
  await restoreBackup(path, to.files, to.store)
  expect(to.store.get(old)).toBeNull()
  expect(to.store.listTemplates().map(t => t.id)).toEqual(['laptop'])
})

it('no lleva el secreto de las sesiones ni imágenes sin uso', async () => {
  const unused = '44444444-4444-4444-8444-444444444444'
  await from.files.write(`captures/${unused}.png`, png)
  await save(from)
  const zip = (await readFile(path)).toString('latin1')
  expect(zip).not.toContain('secreto-de-sesion')
  expect(zip).not.toContain(unused)
})

it('una imagen que ya faltaba no impide respaldar ni restaurar lo demás', async () => {
  await from.files.remove(`captures/${IMAGES.background}.png`)
  await save(from)
  expect(await checkBackup(path)).toMatchObject({ compositions: 2, images: 2 })
  await restoreBackup(path, to.files, to.store)
  expect(to.store.list()).toHaveLength(2)
})

it('una dirección con un código parecido al de una imagen no impide restaurar', async () => {
  // Tiene la forma de un identificador, pero no es un UUID válido
  const id = from.store.create({ ...documentExample(), url: 'https://ejemplo.com/p/12345678-1234-0234-0234-123456789abc' }, 3000)
  await save(from)
  expect(await checkBackup(path)).toMatchObject({ compositions: 3, images: 3 })
  await restoreBackup(path, to.files, to.store)
  expect(to.store.get(id)).toEqual(from.store.get(id))
})

it('acepta uno que se descomprimió y se volvió a comprimir', async () => {
  await zipOf({ 'mi respaldo/respaldo.json': documents(), '__MACOSX/mi respaldo/._respaldo.json': 'x', ...allImages('mi respaldo/') })
  expect(await checkBackup(path)).toMatchObject({ compositions: 2, images: 3 })
})

it('acepta uno de la versión anterior, con Elementos ocultos sin nombre', async () => {
  const [composition] = from.store.list()
  const scene = { ...composition!.document.scenes[0], hidden: ['#aviso'] }
  await zipOf({ 'respaldo.json': documents({ version: 1, compositions: [{ ...composition, document: { ...composition!.document, scenes: [scene] } }] }), ...allImages() })
  await restoreBackup(path, to.files, to.store)
  expect(to.store.list()[0]!.document.scenes[0]!.hidden).toEqual([{ selector: '#aviso', name: '' }])
})

describe('rechaza sin cambiar nada', () => {
  const cases: [string, () => Promise<unknown>][] = [
    ['algo que no es un ZIP', () => writeFile(path, 'hola')],
    ['otro ZIP', () => zipOf({ 'foto.png': png })],
    ['un respaldo cortado', async () => { await save(from); await writeFile(path, (await readFile(path)).subarray(0, -200)) }],
    ['una imagen alterada', async () => {
      await save(from)
      const zip = await readFile(path)
      const at = zip.indexOf(png) + png.length - 20
      zip[at] = zip[at]! ^ 0xFF
      await writeFile(path, zip)
    }],
    ['una imagen que falta', () => zipOf({ 'respaldo.json': documents() })],
    ['algo que no es una imagen', () => zipOf({ 'respaldo.json': documents(), ...allImages(), [`imagenes/${IMAGES.capture}.png`]: '<svg/>' })],
    ['documentos que no son válidos', () => zipOf({ 'respaldo.json': documents({ compositions: [{ id: 'x' }] }), ...allImages() })],
    ['una versión más nueva', () => zipOf({ 'respaldo.json': documents({ version: BACKUP_VERSION + 1 }), ...allImages() })],
  ]
  it.each(cases)('%s', async (_, prepare) => {
    await prepare()
    const kept = to.store.create(documentExample())
    await expect(checkBackup(path)).rejects.toThrow(BackupError)
    expect(to.store.list().map(c => c.id)).toEqual([kept])
  })
})

it('si algo falla al reemplazar, lo que había sigue intacto', () => {
  const kept = to.store.create(documentExample())
  const [one] = from.store.list()
  expect(() => to.store.replaceAll({ compositions: [one!, one!], templates: [] })).toThrow()
  expect(to.store.list().map(c => c.id)).toEqual([kept])
})
