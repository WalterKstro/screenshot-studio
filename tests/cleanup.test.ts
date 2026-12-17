import { mkdtemp, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, it } from 'vitest'
import { cleanUp } from '../server/utils/cleanup'
import { SqliteStore } from '../server/utils/database'
import { DiskStorage } from '../server/utils/storage'
import { documentExample, IMAGES } from './example'

const HOUR = 3_600_000
const now = Date.now()
const UNUSED = '44444444-4444-4444-8444-444444444444'

let root: string
let files: DiskStorage
let store: SqliteStore
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'studio-'))
  files = new DiskStorage(root)
  store = new SqliteStore(join(root, 'studio.db'))
})

async function image(id: string, ageInHours: number) {
  await files.write(`captures/${id}.png`, Buffer.from('x'))
  const date = new Date(now - ageInHours * HOUR)
  await utimes(join(root, `captures/${id}.png`), date, date)
}
const exists = async (id: string) => (await files.read(`captures/${id}.png`)) !== null

it('borra las imágenes sin uso con más de 24 horas y conserva las recientes', async () => {
  await image(UNUSED, 25)
  await image(IMAGES.capture, 23)
  expect(await cleanUp(files, store, now)).toBe(1)
  expect(await exists(UNUSED)).toBe(false)
  expect(await exists(IMAGES.capture)).toBe(true)
})

it('nunca borra lo que usa una Composición, por antiguo que sea', async () => {
  for (const id of Object.values(IMAGES)) await image(id, 10_000)
  store.create(documentExample())
  expect(await cleanUp(files, store, now)).toBe(0)
  for (const id of Object.values(IMAGES)) expect(await exists(id)).toBe(true)
})

it('borrar una Composición no quita las imágenes que comparte con otra', async () => {
  await image(IMAGES.capture, 100)
  const a = store.create(documentExample())
  store.create(documentExample())
  store.remove(a)
  await cleanUp(files, store, now)
  expect(await exists(IMAGES.capture)).toBe(true)
})

it('las 24 horas cuentan desde que dejó de usarse, no desde que se creó', async () => {
  await image(IMAGES.capture, 1000)
  const id = store.create(documentExample())
  await cleanUp(files, store, now)
  store.remove(id)
  await cleanUp(files, store, now + 23 * HOUR)
  expect(await exists(IMAGES.capture)).toBe(true)
  await cleanUp(files, store, now + 25 * HOUR)
  expect(await exists(IMAGES.capture)).toBe(false)
})

it('no toca los marcos ni los secretos', async () => {
  for (const key of ['frames/imac-24.png', 'secrets/session']) {
    await files.write(key, Buffer.from('x'))
    await utimes(join(root, key), new Date(0), new Date(0))
  }
  await cleanUp(files, store, now)
  expect(await files.read('frames/imac-24.png')).not.toBeNull()
  expect(await files.read('secrets/session')).not.toBeNull()
})

it('si no se puede saber qué está en uso, no borra nada', async () => {
  await image(UNUSED, 1000)
  const broken = { usedImages() { throw new Error('base dañada') } }
  await expect(cleanUp(files, broken, now)).rejects.toThrow('base dañada')
  expect(await exists(UNUSED)).toBe(true)
})

it('funciona cuando todavía no hay ninguna imagen', async () => {
  expect(await cleanUp(files, store, now)).toBe(0)
})
