import { describe, expect, it } from 'vitest'
import { BlockedHostError, isPublicAddress, resolvePublic, UnknownHostError } from '../server/utils/address'

describe('isPublicAddress', () => {
  it.each(['93.184.215.14', '1.1.1.1', '2606:4700:4700::1111'])('acepta %s', (ip) => {
    expect(isPublicAddress(ip)).toBe(true)
  })
  it.each([
    '127.0.0.1', '0.0.0.0', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '224.0.0.1',
    '255.255.255.255', '::', '::1', 'fe80::1', 'fd12:3456::1', '::ffff:127.0.0.1', '::ffff:a9fe:a9fe',
    '64:ff9b::7f00:1', '2002:7f00:1::', 'no-es-ip',
  ])('rechaza %s', (ip) => {
    expect(isPublicAddress(ip)).toBe(false)
  })
})

describe('resolvePublic', () => {
  it('rechaza un dominio que apunta a una dirección interna, aunque otra sea pública', async () => {
    await expect(resolvePublic('trampa.test', async () => ['1.1.1.1', '10.0.0.5'])).rejects.toThrow(BlockedHostError)
  })
  it('rechaza IPv6 entre corchetes', async () => {
    await expect(resolvePublic('[::1]')).rejects.toThrow(BlockedHostError)
  })
  it('distingue un dominio que no existe', async () => {
    await expect(resolvePublic('x.test', async () => { throw new Error('ENOTFOUND') })).rejects.toThrow(UnknownHostError)
  })
})
