import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { expect, it } from 'vitest'
import { topColor } from '../server/utils/capture'
import { DiskStorage } from '../server/utils/storage'

it('guarda, lee y devuelve null si no existe', async () => {
  const files = new DiskStorage(await mkdtemp(join(tmpdir(), 'studio-')))
  await files.write('captures/a-1.png', Buffer.from('x'))
  expect((await files.read('captures/a-1.png'))?.toString()).toBe('x')
  expect(await files.read('captures/otro.png')).toBeNull()
})

it('no permite salir de la carpeta de datos', async () => {
  const files = new DiskStorage('/tmp')
  for (const key of ['../a.png', 'captures/../../a.png', 'otra/a.png', 'captures/a.txt']) await expect(files.read(key)).rejects.toThrow()
})

it('elige el color dominante del borde superior', async () => {
  const png = await sharp({ create: { width: 100, height: 50, channels: 3, background: '#123456' } })
    .composite([{ input: { create: { width: 30, height: 2, channels: 3, background: '#ffffff' } }, left: 0, top: 0 }])
    .png().toBuffer()
  expect(await topColor(png)).toBe('#123456')
})
