/** Acepta "ejemplo.com" o una URL completa. Devuelve null si no es una dirección web. */
export function normalizeUrl(input: string): string | null {
  const text = input.trim()
  if (!text || /\s/.test(text)) return null
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(text)
  try {
    const url = new URL(hasScheme ? text : `https://${text}`)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (url.username || url.password) return null
    if (!url.hostname.includes('.') && !url.hostname.startsWith('[')) return null
    return url.href
  }
  catch {
    return null
  }
}

/** La dirección como se muestra: sin https://, www ni barra final. */
export const displayUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?|\/$/g, '')

export const MAX_URLS = 10

/** Direcciones separadas por líneas, espacios o comas. Las repetidas cuentan una vez. */
export function parseUrls(text: string) {
  const urls = new Set<string>()
  const invalid: string[] = []
  for (const item of text.split(/[\s,]+/).filter(Boolean)) {
    const url = normalizeUrl(item)
    if (url) urls.add(url)
    else invalid.push(item)
  }
  return { urls: [...urls], invalid }
}
