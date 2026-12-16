import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser } from 'playwright'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { guardedLaunch } from '../server/utils/capture'
import { startGuardProxy } from '../server/utils/guard-proxy'

// Chromium evita el proxy por su cuenta para loopback y 169.254.x.x (metadatos de la nube).
// ERR_SOCKS_CONNECTION_FAILED demuestra que la petición sí pasó por el proxy y fue rechazada.
let internal: Server
let hits = 0
let port: number
let proxy: Awaited<ReturnType<typeof startGuardProxy>>
let browser: Browser

beforeAll(async () => {
  internal = createServer((_, response) => { hits++; response.end('secreto') })
  await new Promise<void>(resolve => internal.listen(0, '127.0.0.1', resolve))
  port = (internal.address() as AddressInfo).port
  proxy = await startGuardProxy()
  browser = await chromium.launch(guardedLaunch(proxy.port))
}, 30_000)
afterAll(async () => { await browser?.close(); proxy?.close(); internal?.close() })

it.each(['127.0.0.1', 'localhost', 'algo.localhost', '[::1]', '0.0.0.0', '169.254.169.254', '[fe80::1]', '[::ffff:169.254.169.254]', '10.0.0.1'])(
  'Chromium no llega a %s', async (host) => {
    const page = await browser.newPage()
    await expect(page.goto(`http://${host}:${port}/`, { timeout: 8000 })).rejects.toThrow('ERR_SOCKS_CONNECTION_FAILED')
    await page.close()
    expect(hits).toBe(0)
  }, 15_000)
