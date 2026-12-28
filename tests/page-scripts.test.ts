import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { HIDE_AT, HIDE_NOTICES, HIDE_SELECTED, inPage } from '../server/utils/page-scripts'

let browser: Browser
let page: Page
beforeAll(async () => { browser = await chromium.launch() }, 30_000)
afterAll(() => browser?.close())
beforeEach(async () => {
  await page?.close()
  page = await browser.newPage({ viewport: { width: 1000, height: 800 } })
})

const visible = (id: string) => page.locator(`#${id}`).isVisible()
const hideNotices = async (html: string) => {
  await page.setContent(`<main><h1>Sitio</h1><p>Contenido</p></main>${html}`)
  return page.evaluate(inPage(HIDE_NOTICES, '#conocido'))
}
const BOX = 'position:fixed;left:0;right:0;bottom:0;height:200px'

describe('avisos de cookies', () => {
  it.each([
    ['desconocido', `<div id="aviso" style="${BOX}">Usamos cookies. <button>Aceptar todo</button></div>`],
    ['en inglés', `<div id="aviso" style="${BOX}">We value your privacy <a href="#">Manage choices</a></div>`],
    ['dentro de un iframe', `<div id="aviso" style="${BOX}"><iframe title="SP Consent Message"></iframe></div>`],
    ['en una ventana', '<dialog id="aviso" open>Este sitio usa cookies <button>Rechazar</button></dialog>'],
    ['de la lista', '<div id="conocido"><p id="aviso">Hola</p></div>'],
  ])('oculta uno %s', async (_, html) => {
    expect(await hideNotices(html)).toBeGreaterThan(0)
    expect(await visible('aviso')).toBe(false)
  })

  it('oculta uno metido en un componente web', async () => {
    await page.setContent('<main>Sitio</main><div id="host"></div>')
    await page.evaluate(`document.querySelector('#host').attachShadow({ mode: 'open' }).innerHTML = '<div id="aviso" style="${BOX}">Usamos cookies <button>OK</button></div>'`)
    await page.evaluate(inPage(HIDE_NOTICES, '#conocido'))
    expect(await visible('aviso')).toBe(false)
  })

  it('quita también el velo y devuelve el desplazamiento', async () => {
    await hideNotices(`<style>body{overflow:hidden;height:3000px}</style>
      <div id="velo" style="position:fixed;inset:0;background:rgba(0,0,0,.5)"></div>
      <div id="aviso" style="${BOX}">Usamos cookies <button>Aceptar</button></div>`)
    expect(await visible('velo')).toBe(false)
    expect(await page.evaluate('scrollTo(0, 500), scrollY')).toBe(500)
  })

  it.each([
    ['una cabecera fija con un enlace a la política', `<header id="queda" style="${BOX}">Marca <a href="#">Política de cookies</a> <button>Configurar</button></header>`],
    ['un chat', `<div id="queda" style="${BOX}">¿Te ayudamos? <button>Aceptar</button></div>`],
    ['un texto sobre cookies que no flota', '<section id="queda">Receta de cookies <button>Aceptar</button></section>'],
    ['un sitio entero dentro de algo fijo', `<div id="queda" style="position:fixed;inset:0"><main>Tienda de cookies <button>Aceptar</button></main></div>`],
    ['un velo sin aviso', '<div id="queda" style="position:fixed;inset:0;background:rgba(0,0,0,.5)"></div>'],
  ])('no toca %s', async (_, html) => {
    expect(await hideNotices(html)).toBe(0)
    expect(await visible('queda')).toBe(true)
  })

  it('no pulsa nada', async () => {
    await hideNotices(`<div id="aviso" style="${BOX}" onclick="document.title = 'pulsado'">Usamos cookies <button>Aceptar</button></div>`)
    expect(await page.title()).toBe('')
  })
})

describe('ocultar con un clic', () => {
  const html = `<main style="height:600px"><h1 id="titulo" style="margin:0;height:100px">Sitio</h1></main>
    <div><div style="position:fixed;right:0;bottom:0;width:200px;height:200px"><span><b>Chat</b></span></div></div>`

  it('oculta todo lo que flota, y el selector lo vuelve a encontrar en otra visita', async () => {
    await page.setContent(html)
    const { selector, name } = await page.evaluate(inPage(HIDE_AT, 810, 610)) as { selector: string, name: string }
    expect(name).toBe('Chat')
    expect(await page.getByText('Chat').isVisible()).toBe(false)
    await page.setContent(html)
    expect(await page.getByText('Chat').isVisible()).toBe(true)
    await page.evaluate(inPage(HIDE_SELECTED, ['#ya-no-existe', '(mal escrito', selector]))
    expect(await page.getByText('Chat').isVisible()).toBe(false)
    expect(await visible('titulo')).toBe(true)
  })

  it('oculta algo que no flota sin llevarse el resto', async () => {
    await page.setContent(html)
    expect(await page.evaluate(inPage(HIDE_AT, 50, 50))).toEqual({ selector: '#titulo', name: 'Sitio' })
    expect(await page.getByText('Chat').isVisible()).toBe(true)
  })

  it.each([
    ['el principio de su texto', `Usamos   cookies\n ${'y más '.repeat(200)}`, /^Usamos cookies y más .{30,}$/, 100],
    ['lo que dice a los lectores de pantalla', '<button aria-label="Abrir chat" style="width:90px;height:90px"></button>', /^Abrir chat$/, 100],
    ['«Imagen» si es una y no dice nada', '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" style="width:90px;height:90px">', /^Imagen$/, 100],
    ['nada si no tiene con qué', '<i></i>', /^$/, 0],
  ])('le da un nombre: %s', async (_, content, name, max) => {
    await page.setContent(`<div style="position:fixed;left:300px;top:300px;width:100px;height:100px;overflow:hidden;background:red">${content}</div>`)
    const found = await page.evaluate(inPage(HIDE_AT, 350, 350)) as { name: string }
    expect(found.name).toMatch(name)
    expect(found.name.length).toBeLessThanOrEqual(max)
  })

  it('en el fondo de la página no hay nada que ocultar', async () => {
    await page.setContent(html)
    expect(await page.evaluate(inPage(HIDE_AT, 50, 400))).toBeNull()
    expect(await page.evaluate(inPage(HIDE_AT, 50, 790))).toBeNull()
  })
})
