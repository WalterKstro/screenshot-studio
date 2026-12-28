import { chromium, type Browser, type LaunchOptions } from 'playwright'

/** Capturar puede tardar mucho: exportar tiene su propia fila para no esperarlo */
type Line = 'capture' | 'export'
const last: Record<Line, Promise<unknown>> = { capture: Promise.resolve(), export: Promise.resolve() }

export class DeadlineError extends Error {}

/**
 * Abre un Chromium para una sola tarea y lo cierra al terminar. En cada fila van de una en una:
 * así nunca hay más de dos, la memoria tiene un tope y en reposo no se gasta nada.
 * El plazo es total: un sitio que bloquee la página no puede dejar esperando a las demás tareas.
 */
export function withBrowser<T>(line: Line, options: LaunchOptions, task: (browser: Browser) => Promise<T>, deadline = 90_000): Promise<T> {
  const run = async () => {
    const browser = await chromium.launch({ chromiumSandbox: useRuntimeConfig().chromiumSandbox, timeout: 30_000, ...options })
    let timer: NodeJS.Timeout | undefined
    const expired = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new DeadlineError()), deadline)
    })
    try { return await Promise.race([task(browser), expired]) }
    finally {
      clearTimeout(timer)
      await Promise.race([browser.close().catch(() => {}), new Promise(resolve => setTimeout(resolve, 10_000))])
    }
  }
  const result = last[line].then(run, run)
  last[line] = result.catch(() => {})
  return result
}
