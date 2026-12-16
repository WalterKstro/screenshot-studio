import { connect, createServer, type AddressInfo, type Socket } from 'node:net'
import { BlockedHostError, resolvePublic, type Resolver } from './address'

// Proxy SOCKS5 mínimo por el que sale todo el tráfico de Chromium al capturar.
// Comprueba cada conexión (redirecciones, imágenes, scripts) y conecta a la misma
// dirección que comprobó, así un dominio no puede cambiar de IP entre ambos pasos.

const reply = (code: number) => Buffer.from([5, code, 0, 1, 0, 0, 0, 0, 0, 0])
const OK = 0, FAILED = 1, NOT_ALLOWED = 2, UNREACHABLE = 4, BAD_COMMAND = 7

function open(addresses: string[], port: number): Promise<Socket> {
  const [address, ...rest] = addresses
  return new Promise((resolve, reject) => {
    const socket = connect({ host: address!, port })
    const timer = setTimeout(() => socket.destroy(new Error('timeout')), 10_000)
    socket.once('connect', () => { clearTimeout(timer); socket.removeAllListeners('error'); resolve(socket) })
    socket.once('error', (error) => {
      clearTimeout(timer)
      rest.length ? open(rest, port).then(resolve, reject) : reject(error)
    })
  })
}

/** Lee el destino de una petición SOCKS5. Devuelve null si aún faltan bytes. */
function parseTarget(b: Buffer) {
  if (b.length < 5) return null
  const type = b[3]
  const length = type === 1 ? 4 : type === 4 ? 16 : type === 3 ? b[4]! + 1 : -1
  if (length < 0) return { host: '', port: 0, size: b.length }
  const end = 4 + length
  if (b.length < end + 2) return null
  const raw = b.subarray(4, end)
  const host = type === 3
    ? raw.subarray(1).toString('latin1')
    : type === 1 ? raw.join('.') : raw.toString('hex').match(/.{4}/g)!.join(':')
  return { host, port: b.readUInt16BE(end), size: end + 2 }
}

export async function startGuardProxy(resolver?: Resolver) {
  const sockets = new Set<Socket>()
  const track = (s: Socket) => { sockets.add(s); s.once('close', () => sockets.delete(s)) }

  const server = createServer((client) => {
    track(client)
    client.on('error', () => client.destroy())
    let buffer = Buffer.alloc(0)
    let greeted = false

    const onData = async (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk])
      if (!greeted) {
        if (buffer.length < 2 || buffer.length < 2 + buffer[1]!) return
        if (buffer[0] !== 5) return client.destroy()
        buffer = buffer.subarray(2 + buffer[1]!)
        greeted = true
        client.write(Buffer.from([5, 0]))
      }
      const target = parseTarget(buffer)
      if (!target) return
      client.off('data', onData)
      client.pause()
      if (buffer[1] !== 1 || !target.host) return client.end(reply(BAD_COMMAND))
      const early = buffer.subarray(target.size)
      try {
        const addresses = await resolvePublic(target.host, resolver)
        const remote = await open(addresses, target.port)
        track(remote)
        remote.on('error', () => client.destroy())
        remote.on('close', () => client.destroy())
        client.on('close', () => remote.destroy())
        if (client.destroyed) return remote.destroy()
        client.write(reply(OK))
        if (early.length) remote.write(early)
        client.pipe(remote)
        remote.pipe(client)
      }
      catch (error) {
        client.end(reply(error instanceof BlockedHostError ? NOT_ALLOWED : target.port ? UNREACHABLE : FAILED))
      }
    }
    client.on('data', onData)
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return {
    port: (server.address() as AddressInfo).port,
    close: () => { for (const s of sockets) s.destroy(); server.close() },
  }
}
