import { chromium, type Browser, type LaunchOptions } from 'playwright'

let last: Promise<unknown> = Promise.resolve()

/**
 * Abre un Chromium para una sola tarea y lo cierra al terminar. Van de una en una:
 * así la memoria tiene un tope y en reposo no se gasta nada.
 */
export function withBrowser<T>(options: LaunchOptions, task: (browser: Browser) => Promise<T>): Promise<T> {
  const run = async () => {
    const browser = await chromium.launch({ chromiumSandbox: useRuntimeConfig().chromiumSandbox, ...options })
    try { return await task(browser) }
    finally { await browser.close() }
  }
  const result = last.then(run, run)
  last = result.catch(() => {})
  return result
}
