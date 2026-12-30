import { randomUUID } from 'node:crypto'
import { devices as profiles, type LaunchOptions, type Page } from 'playwright'
import sharp from 'sharp'
import { hiddenElementSchema, type Capture, type HiddenElement } from '~~/shared/composition'
import { viewports, type ViewportId } from '~~/shared/frames'
import { startGuardProxy } from './guard-proxy'
import { HIDE_AT, HIDE_NOTICES, HIDE_SELECTED, inPage, PENDING_IMAGES } from './page-scripts'

// Contenedores de los avisos de cookies más usados
const COOKIE_BANNERS = [
  '#onetrust-consent-sdk', '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay', '#usercentrics-root',
  '#usercentrics-cmp-ui', '#didomi-host', '#qc-cmp2-container', '#truste-consent-track', '#iubenda-cs-banner',
  '#cmplz-cookiebanner-container', '#hs-eu-cookie-confirmation', '#termly-code-snippet-support', '#cookie-law-info-bar',
  '.cky-consent-container', '.cky-overlay', '.fc-consent-root', '.osano-cm-window', '.cc-window', '#cookiescript_injected',
  '[id^=sp_message_container]', '#klaro', '#axeptio_overlay', '#tarteaucitronRoot', '#cookie-notice', '#BorlabsCookieBox', '#shopify-pc__banner',
].join(',')

export class CaptureError extends Error {}
/** El sitio se capturó bien, pero en el punto elegido no había nada */
export class NothingToHideError extends Error {}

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

/** Colores principales de una imagen: pesan más los que más se ven y los más vivos. */
export async function palette(image: Buffer, count = 6) {
  const data = await sharp(image).resize(64, 64, { fit: 'fill', kernel: 'nearest' }).removeAlpha().raw().toBuffer()
  const groups = new Map<number, { n: number, rgb: [number, number, number] }>()
  for (let i = 0; i < data.length; i += 3) {
    const rgb: [number, number, number] = [data[i]!, data[i + 1]!, data[i + 2]!]
    const key = (rgb[0] >> 4) << 8 | (rgb[1] >> 4) << 4 | rgb[2] >> 4
    const group = groups.get(key)
    if (group) group.n++
    else groups.set(key, { n: 1, rgb })
  }
  const ranked = [...groups.values()]
    .filter(g => g.n > 3)
    .map(g => ({ ...g, score: Math.sqrt(g.n) * (0.25 + (Math.max(...g.rgb) - Math.min(...g.rgb)) / 255) }))
    .sort((a, b) => b.score - a.score)
  const chosen: [number, number, number][] = []
  for (const { rgb } of ranked) {
    if (chosen.length === count) break
    if (chosen.every(c => Math.hypot(c[0] - rgb[0], c[1] - rgb[1], c[2] - rgb[2]) > 60)) chosen.push(rgb)
  }
  return chosen.map(rgb => `#${Buffer.from(rgb).toString('hex')}`)
}

/** Guarda una imagen PNG y devuelve lo que el editor necesita saber de ella. */
export async function storeCapture(png: Buffer): Promise<Capture> {
  const capture = { id: randomUUID(), topColor: await topColor(png), palette: await palette(png) }
  await useFiles().write(`captures/${capture.id}.png`, png)
  return capture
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

type Options = {
  scroll?: number
  wait?: number
  /** Selectores de los Elementos ocultos */
  hidden?: string[]
  /** Punto de la pantalla, en píxeles CSS, donde hay algo más que ocultar */
  hideAt?: { x: number, y: number }
}

/** Lo más que se esperan las imágenes que siguen cargando cuando todo lo demás ya está. */
const LATE_IMAGES = 8_000

/** Espera a que no falten imágenes a la vista. Devuelve si quedó alguna. */
async function waitForImages(page: Page) {
  const until = Date.now() + LATE_IMAGES
  while (await page.evaluate(`(${PENDING_IMAGES})()`).catch(() => 0)) {
    if (Date.now() > until) return true
    await page.waitForTimeout(150)
  }
  return false
}

/** Con `hideAt`, devuelve además lo que se ocultó. */
export async function captureSite(url: string, id: ViewportId, { scroll = 0, wait = 0, hidden = [], hideAt }: Options = {}): Promise<{ capture: Capture, hid: HiddenElement | null }> {
  const { width, height, density, mobile } = viewports[id]
  const proxy = await startGuardProxy()
  try {
    const taken = await withBrowser('capture', guardedLaunch(proxy.port), async (browser) => {
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: density,
        isMobile: mobile,
        hasTouch: mobile,
        // Algunos sitios eligen su versión móvil por el navegador, no por el ancho.
        // En escritorio tampoco vale el de fábrica: dice «HeadlessChrome» y hay sitios que responden 403 solo por eso
        userAgent: profiles[!mobile ? 'Desktop Chrome' : id === 'iphone-18-pro' ? 'iPhone 15 Pro' : 'iPad Pro 11'].userAgent,
        locale: 'es',
        reducedMotion: 'reduce',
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
      await page.waitForTimeout(800 + wait * 1000)
      // Si el sitio cambia de página justo entonces, la segunda pasada lo cubre
      const hide = async () => {
        await page.evaluate(inPage(HIDE_NOTICES, COOKIE_BANNERS)).catch(() => {})
        await page.evaluate(inPage(HIDE_SELECTED, hidden)).catch(() => {})
      }
      await hide()
      if (scroll) {
        await page.evaluate(`window.scrollTo({ top: ${Number(scroll)}, behavior: 'instant' })`)
        // Da tiempo a lo que aparece al desplazarse
        await page.waitForTimeout(1000)
      }
      const incomplete = await waitForImages(page)
      // Otra vez: los avisos suelen llegar tarde, y al desplazarse aparecen cosas nuevas
      await hide()
      let hid: HiddenElement | null = null
      if (hideAt) {
        const found = hiddenElementSchema.safeParse(await page.evaluate(inPage(HIDE_AT, hideAt.x, hideAt.y)))
        if (!found.success) throw new NothingToHideError('Ahí no hay nada que se pueda ocultar. Prueba en otro punto.')
        hid = found.data
      }
      const png = await page.screenshot({
        animations: 'disabled',
        caret: 'hide',
        style: `${COOKIE_BANNERS}{display:none!important}`,
        timeout: 20_000,
      })
      return { png, hid, incomplete }
    })
    const capture = await storeCapture(taken.png)
    return { capture: taken.incomplete ? { ...capture, incomplete: true } : capture, hid: taken.hid }
  }
  finally { proxy.close() }
}
