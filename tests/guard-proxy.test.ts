import { connect, createServer, type AddressInfo, type Server } from 'node:net'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { startGuardProxy } from '../server/utils/guard-proxy'

let target: Server
let hits = 0
let proxy: Awaited<ReturnType<typeof startGuardProxy>>

beforeAll(async () => {
  target = createServer((s) => { hits++; s.end('secreto') })
  await new Promise<void>(r => target.listen(0, '127.0.0.1', r))
  proxy = await startGuardProxy(async host => (host === 'interno.test' ? ['127.0.0.1'] : []))
})
afterAll(() => { proxy.close(); target.close() })

/** Pide una conexión al proxy y devuelve su código de respuesta. Con `split`, envía byte a byte. */
function request(host: string, port: number, { type = 3, split = false } = {}) {
  const address = type === 3 ? Buffer.concat([Buffer.from([host.length]), Buffer.from(host)]) : Buffer.from(host.split('.').map(Number))
  const tail = Buffer.alloc(2)
  tail.writeUInt16BE(port)
  const bytes = Buffer.concat([Buffer.from([5, 1, 0]), Buffer.from([5, 1, 0, type]), address, tail])
  return new Promise<number>((resolve, reject) => {
    const socket = connect(proxy.port, '127.0.0.1')
    let data = Buffer.alloc(0)
    socket.on('data', (d) => { data = Buffer.concat([data, d]); if (data.length >= 4) { resolve(data[3]!); socket.destroy() } })
    socket.on('error', reject)
    socket.on('connect', async () => {
      if (!split) return socket.write(bytes)
      for (const b of bytes) { socket.write(Buffer.from([b])); await new Promise(r => setTimeout(r, 2)) }
    })
  })
}

it('no conecta con direcciones internas, ni por IP ni por dominio', async () => {
  const { port } = target.address() as AddressInfo
  expect(await request('127.0.0.1', port, { type: 1 })).toBe(2)
  expect(await request('interno.test', port)).toBe(2)
  expect(await request('interno.test', port, { split: true })).toBe(2)
  expect(hits).toBe(0)
})

it('responde con error si el dominio no existe', async () => {
  expect(await request('nada.test', 80)).toBe(4)
})
