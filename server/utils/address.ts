import { lookup } from 'node:dns/promises'
import ipaddr from 'ipaddr.js'

/** Solo las direcciones públicas de internet. Todo lo demás (privadas, loopback, metadatos de la nube) queda fuera. */
export function isPublicAddress(address: string) {
  // process() convierte ::ffff:10.0.0.1 en 10.0.0.1 antes de evaluar
  return ipaddr.isValid(address) && ipaddr.process(address).range() === 'unicast'
}

export class BlockedHostError extends Error {}
export class UnknownHostError extends Error {}

export type Resolver = (host: string) => Promise<string[]>

const systemResolver: Resolver = async host =>
  (await lookup(host, { all: true })).sort((a, b) => a.family - b.family).map(r => r.address)

/** Resuelve un host y falla si alguna de sus direcciones no es pública. */
export async function resolvePublic(host: string, resolver: Resolver = systemResolver) {
  const name = host.replace(/^\[|\]$/g, '')
  let addresses: string[]
  if (ipaddr.isValid(name)) addresses = [name]
  else {
    try { addresses = await resolver(name) }
    catch { throw new UnknownHostError(name) }
  }
  if (!addresses.length) throw new UnknownHostError(name)
  if (!addresses.every(isPublicAddress)) throw new BlockedHostError(name)
  return addresses
}
