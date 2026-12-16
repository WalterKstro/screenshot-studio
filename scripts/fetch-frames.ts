// Descarga los Marcos realistas a la carpeta de datos. No se incluyen en el repositorio (ADR 0004).
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { DiskStorage } from '../server/utils/storage'

const COMMIT = '0aac7ccf5e720b4f7a72a5078dfa7e25e589ac25'
const frames = [{
  id: 'macbook-pro-14',
  path: 'Exports/MacBook/MacBook Pro/14/MacBook Pro 14 - Silver.png',
  sha256: '310747e7bad271430787dfa014eaf78be04ed712e3e5ff365b49dd2e897fb860',
}, {
  id: 'imac-24',
  path: 'Exports/Mac Desktop/iMac 24/iMac 24 - Silver.png',
  sha256: 'e20690ce8aea8585bcd0016e744716b55b46f58f3de8367c3377eefe570ae2b3',
}, {
  id: 'ipad-pro-11',
  path: 'Exports/iPadOS/iPad Pro/M4 & M5/11/iPad Pro 11 M4 & M5 - Landscape - Silver.png',
  sha256: '80e339bb6d0267c337d38b9db48042470005422512698aa72dc653695267cf66',
}, {
  id: 'iphone-18-pro',
  path: 'Exports/iOS/18 Pro/18 Pro - Black.png',
  sha256: '23ad13285207e17752b8f32ede84edbb497dae17db307f034af8792f66488f70',
}]

if (process.env.NUXT_PUBLIC_REALISTIC_FRAMES === 'false') {
  console.log('Marcos realistas desactivados')
  process.exit()
}

const files = new DiskStorage(resolve(process.env.NUXT_DATA_DIR || './data'))
for (const { id, path, sha256 } of frames) {
  const key = `frames/${id}.png`
  if (await files.read(key)) { console.log(`${id}: ya estaba`); continue }
  const response = await fetch(`https://raw.githubusercontent.com/jamesjingyi/mockup-device-frames/${COMMIT}/${encodeURI(path)}`)
  if (!response.ok) throw new Error(`${id}: GitHub respondió ${response.status}`)
  const data = Buffer.from(await response.arrayBuffer())
  if (createHash('sha256').update(data).digest('hex') !== sha256) throw new Error(`${id}: el archivo no es el esperado`)
  await files.write(key, data)
  console.log(`${id}: descargado`)
}
