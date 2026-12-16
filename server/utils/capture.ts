import { randomUUID } from 'node:crypto'
import type { LaunchOptions } from 'playwright'
import sharp from 'sharp'
import { captureViewport, devices, type Capture, type DeviceId } from '~~/shared/composition'
import { startGuardProxy } from './guard-proxy'

// Contenedores de los avisos de cookies más usados
const COOKIE_BANNERS = [
  '#onetrust-consent-sdk', '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay', '#usercentrics-root',
  '#usercentrics-cmp-ui', '#didomi-host', '#qc-cmp2-container', '#truste-consent-track', '#iubenda-cs-banner',
  '#cmplz-cookiebanner-container', '#hs-eu-cookie-confirmation', '#termly-code-snippet-support', '#cookie-law-info-bar',
  '.cky-consent-container', '.cky-overlay', '.fc-consent-root', '.osano-cm-window', '.cc-window', '#cookiescript_injected',
].join(',')

export class CaptureError extends Error {}

/** Color más repetido en el borde superior: es el que continúa el sitio bajo el notch. */
export async function topColor(png: Buffer) {
  const { width } = await sharp(png).metadata()
  const data = await sharp(png).extract({ left: 0, top: 0, width, height: 2 }).removeAlpha().raw().toBuffer()
  const counts = new Map<string, number>()
  for (let i = 0; i < data.length; i += 3) {
    const color = `#${data.toString('hex', i, i + 3)}`
    counts.set(color, (counts.get(color) ?? 0) + 1)
  }
  return [...counts].reduce((a, b) => (b[1] > a[1] ? b : a))[0]
}

/** Opciones con las que todo el tráfico de Chromium pasa por el proxy, sin excepciones. */
export const guardedLaunch = (port: number): LaunchOptions => ({
  // <-loopback> anula la regla interna de Chromium que se salta el proxy en localhost y 169.254.x.x
  proxy: { server: `socks5://127.0.0.1:${port}`, bypass: '<-loopback>' },
  args: [
    // Tampoco salen por su cuenta ni DNS ni WebRTC. La excepción es solo para alcanzar el propio proxy
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
    '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
  ],
})

export async function captureSite(url: string, device: DeviceId): Promise<Capture> {
  const proxy = await startGuardProxy()
  try {
    const png = await withBrowser(guardedLaunch(proxy.port), async (browser) => {
      const context = await browser.newContext({
        viewport: captureViewport(device),
        deviceScaleFactor: devices[device].density,
        locale: 'es',
        reducedMotion: 'reduce',
        bypassCSP: true,
        acceptDownloads: false,
        serviceWorkers: 'block',
      })
      const page = await context.newPage()
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 }).catch((error: Error) => {
        throw new CaptureError(/timeout/i.test(error.message)
          ? 'El sitio tardó demasiado en responder. Inténtalo de nuevo.'
          : 'No se pudo abrir el sitio. Revisa que la dirección funcione en tu navegador.')
      })
      if (response && response.status() >= 400) {
        throw new CaptureError(`El sitio respondió con un error ${response.status()}. Puede que la página no exista o que bloquee capturas.`)
      }
      // Cada espera tiene tope: hay sitios que nunca dejan de cargar
      await page.waitForLoadState('load', { timeout: 15_000 }).catch(() => {})
      await page.waitForLoadState('networkidle', { timeout: 4_000 }).catch(() => {})
      await page.addStyleTag({ content: `${COOKIE_BANNERS}{display:none!important}` }).catch(() => {})
      await page.waitForTimeout(800)
      return page.screenshot({ animations: 'disabled', caret: 'hide', timeout: 20_000 })
    })
    const capture = { id: randomUUID(), topColor: await topColor(png) }
    await useFiles().write(`captures/${capture.id}.png`, png)
    return capture
  }
  finally { proxy.close() }
}
