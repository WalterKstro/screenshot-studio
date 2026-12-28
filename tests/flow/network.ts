// Se carga antes que la app, solo en la prueba del flujo: `bun --preload tests/flow/network.ts`.
// Hace que sitio.test parezca un sitio público y lleva sus conexiones al sitio de ejemplo local.
// La app no cambia ni sabe que esto existe: sigue comprobando y rechazando las direcciones internas.
import { mock } from 'bun:test'
import * as dns from 'node:dns/promises'
import * as net from 'node:net'

const HOST = 'sitio.test'
// Cualquiera que la app considere pública. Nunca se llega a conectar con ella
const ADDRESS = '1.1.1.1'
const port = Number(process.env.EXAMPLE_SITE_PORT)

// Copias: al sustituir los módulos, los originales dejan de estar a mano
const { lookup } = dns
const { connect } = net

const fakeDns = {
  ...dns,
  lookup: async (host: string, options: object) => (host === HOST ? [{ address: ADDRESS, family: 4 }] : lookup(host, options)),
}
const fakeNet = {
  ...net,
  connect: (...args: unknown[]) => {
    const [target] = args as [{ host?: string }]
    return target?.host === ADDRESS ? connect({ host: '127.0.0.1', port }) : (connect as (...a: unknown[]) => net.Socket)(...args)
  },
}
mock.module('node:dns/promises', () => ({ ...fakeDns, default: fakeDns }))
mock.module('node:net', () => ({ ...fakeNet, default: fakeNet }))
