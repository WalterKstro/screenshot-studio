// Código que corre dentro del sitio capturado. Va como texto porque no es código del servidor: no comparte
// tipos ni variables con él. El sitio no es de confianza: lo que devuelve se valida y nunca se inserta como HTML o CSS.

/** Llama a una de estas funciones dentro de la página, con sus datos como JSON. */
export const inPage = (script: string, ...args: unknown[]) => `(${script})(${args.map(a => JSON.stringify(a)).join(',')})`

const VISIBLE = `(e) => {
  const r = e.getBoundingClientRect()
  return r.width > 8 && r.height > 8 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth
}`

/**
 * Oculta los avisos de cookies por cómo se ven: algo que flota sobre la página, habla de cookies y ofrece responder.
 * Con el aviso se va también el velo que oscurece la página. No pulsa nada: ni acepta ni rechaza.
 */
export const HIDE_NOTICES = `(known) => {
  const visible = ${VISIBLE}
  const TOPIC = /cookie|consent|gdpr|rgpd|privacidad|privacy|datenschutz|confidentialit/i
  const ANSWER = /acept|accept|agree|rechaz|reject|decline|deny|refus|consent|manage|config|gestion|prefer|settings|entendido|got it|allow|permitir|zustimmen|akzeptieren|ablehnen|accetta|rifiuta|continu|^ok$/i
  const hide = e => e.style.setProperty('display', 'none', 'important')
  const all = []
  const walk = (root) => {
    for (const e of root.querySelectorAll('*')) {
      all.push(e)
      if (e.shadowRoot) walk(e.shadowRoot)
    }
  }
  walk(document)
  const floating = all.filter((e) => {
    if (e.matches('html, body')) return false
    const s = getComputedStyle(e)
    return (s.position === 'fixed' || s.position === 'sticky' || e.matches('dialog[open]')) && s.display !== 'none'
  })
  const isFrame = e => e.matches('iframe') && TOPIC.test([e.title, e.name, e.id, e.src].join(' '))
  const isNotice = (e) => {
    if (!visible(e) || e.querySelector('main, [role=main], h1 ~ article')) return false
    if (isFrame(e) || [...e.querySelectorAll('iframe')].some(isFrame)) return true
    const text = e.innerText || ''
    if (text.length > 6000 || !TOPIC.test(text)) return false
    const buttons = [...e.querySelectorAll('button, [role=button], a, input[type=button], input[type=submit]')]
    // Una cabecera fija con un enlace a la política de cookies no es un aviso
    return !e.matches('header, nav') && !e.querySelector('nav') && buttons.some(b => ANSWER.test((b.innerText || b.value || '').trim()))
  }
  const notices = floating.filter(isNotice)
  const listed = [...document.querySelectorAll(known)].filter(e => getComputedStyle(e).display !== 'none')
  for (const e of [...notices, ...listed]) hide(e)
  if (!notices.length && !listed.length) return 0
  for (const e of floating) {
    const r = e.getBoundingClientRect()
    const s = getComputedStyle(e)
    const covers = r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95
    const veil = s.backdropFilter !== 'none' || Number(s.opacity) < 1 || /^rgba\\(.*, 0?\\.\\d+\\)$|\\/ 0?\\.\\d+\\)$/.test(s.backgroundColor)
    if (covers && veil && !(e.innerText || '').trim() && !e.querySelector('img, video, canvas, iframe')) hide(e)
  }
  // Muchos avisos bloquean el desplazamiento
  for (const e of [document.documentElement, document.body]) {
    if (getComputedStyle(e).overflowY === 'hidden') e.style.setProperty('overflow', 'visible', 'important')
    if (e === document.body && getComputedStyle(e).position === 'fixed') e.style.setProperty('position', 'static', 'important')
  }
  return notices.length + listed.length
}`

/** Imágenes a la vista que siguen cargando. */
export const PENDING_IMAGES = `() => [...document.images].filter(i => !i.complete && (${VISIBLE})(i)).length`

/** Oculta lo que coincida con cada selector. Los que ya no existen se ignoran. */
export const HIDE_SELECTED = `(selectors) => {
  for (const selector of selectors) {
    try { document.querySelectorAll(selector).forEach(e => e.style.setProperty('display', 'none', 'important')) }
    catch {}
  }
}`

/**
 * Oculta lo que hay en un punto de la pantalla y devuelve un selector con el que volver a encontrarlo, y su nombre.
 * Si está dentro de algo que flota, se oculta todo eso. null si ahí solo está el fondo de la página.
 */
export const HIDE_AT = `(x, y) => {
  const page = e => !e || e.matches('html, body, main, [role=main]') || (e.parentElement === document.body && e.querySelector('main, [role=main]'))
  let target = document.elementFromPoint(x, y)
  if (page(target)) return null
  for (let e = target; e && !page(e); e = e.parentElement) {
    if (['fixed', 'sticky'].includes(getComputedStyle(e).position) || e.matches('dialog[open]')) { target = e; break }
  }
  // Un texto o icono suelto suele llenar a su contenedor: se quita entero, sin dejar una caja vacía
  for (let e = target.parentElement; e && !page(e); e = e.parentElement) {
    const a = target.getBoundingClientRect(), b = e.getBoundingClientRect()
    if (b.width - a.width > 4 || b.height - a.height > 4) break
    target = e
  }
  const only = selector => document.querySelectorAll(selector).length === 1
  const parts = []
  for (let e = target; e && e !== document.documentElement; e = e.parentElement) {
    const id = e.id && '#' + CSS.escape(e.id)
    if (id && only(id)) { parts.unshift(id); break }
    if (e === document.body) { parts.unshift('body'); break }
    parts.unshift(e.localName + ':nth-child(' + ([...e.parentElement.children].indexOf(e) + 1) + ')')
  }
  const attribute = name => (target.matches('[' + name + ']') ? target : target.querySelector('[' + name + ']'))?.getAttribute(name) || ''
  const text = [target.innerText || '', ...['aria-label', 'alt', 'title'].map(attribute)].map(t => t.replace(/\\s+/g, ' ').trim()).find(Boolean)
  const MEDIA = 'img, picture, svg, video, canvas'
  const name = text ? text.slice(0, 100).trim() : target.matches(MEDIA) || target.querySelector(MEDIA) ? 'Imagen' : ''
  target.style.setProperty('display', 'none', 'important')
  return { selector: parts.join(' > '), name }
}`
