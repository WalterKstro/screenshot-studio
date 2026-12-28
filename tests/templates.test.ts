import { describe, expect, it } from 'vitest'
import { guides } from '../shared/centering'
import { documentSchema, sceneWidth } from '../shared/composition'
import { frameGeometry } from '../shared/frames'
import { fromTemplate, includedTemplates, placeContents, templateName, templateSchema, toTemplate, type Content } from '../shared/templates'
import { documentExample, IMAGES } from './example'

describe.each(includedTemplates)('plantilla $name', ({ template }) => {
  it('es válida', () => expect(templateSchema.parse(template)).toEqual(template))
  it('ninguna Escena se sale de la imagen', () => {
    for (const s of template.scenes) {
      const width = sceneWidth(s, template.size)
      const g = frameGeometry(s.frame)
      const height = width * g.height / g.width
      expect(s.x - width / 2).toBeGreaterThan(0)
      expect(s.x + width / 2).toBeLessThan(template.size.width)
      expect(s.y - height / 2).toBeGreaterThan(0)
      expect(s.y + height / 2).toBeLessThan(template.size.height)
    }
  })
})

it.each(includedTemplates.filter(t => t.template.scenes.length === 1))('la única Escena de $name se ve centrada', ({ template }) => {
  expect(guides(template.scenes, 0, template.size)).toHaveLength(2)
})

it('una Plantilla no guarda el sitio, las Capturas ni las Imágenes propias', () => {
  const template = toTemplate(documentExample())
  expect(templateSchema.parse(template)).toEqual(template)
  const text = JSON.stringify(template)
  for (const secret of ['ejemplo.com', ...Object.values(IMAGES)]) expect(text).not.toContain(secret)
})

it('el nombre no puede quedar vacío', () => {
  expect(templateName.safeParse('   ').success).toBe(false)
  expect(templateName.parse('  Mi portada ')).toBe('Mi portada')
})

describe('al cambiar de Plantilla', () => {
  const site = 'https://ejemplo.com/'
  const capture = { id: IMAGES.capture, topColor: '#ffffff', palette: [] }
  const image = { id: IMAGES.upload, topColor: '#000000', palette: [] }
  const laptop: Content = { screen: 'macbook-pro-14', source: 'main', ownUrl: '', upload: null, scroll: 300, wait: 2, hidden: [{ selector: '#aviso', name: '' }], capture }
  const phone: Content = { screen: 'iphone-18-pro', source: 'upload', ownUrl: '', upload: image, scroll: 0, wait: 0, hidden: [], capture: image }

  it('cada imagen va a la Escena de su mismo tipo de pantalla, sin importar el orden', () => {
    const { contents } = placeContents(['macbook-pro-14', 'ipad-pro-11', 'iphone-18-pro'], site, [phone, laptop], [])
    expect(contents[0]).toEqual(laptop)
    expect(contents[2]).toEqual(phone)
  })

  it('la Escena de más muestra el sitio principal', () => {
    const { contents } = placeContents(['macbook-pro-14', 'ipad-pro-11'], site, [laptop], [])
    expect(contents[1]).toEqual({ screen: 'ipad-pro-11', source: 'main', ownUrl: '', upload: null, scroll: 0, wait: 0, hidden: [], capture: null })
  })

  it('sin sitio, la Escena de más muestra la Imagen propia', () => {
    const { contents } = placeContents(['iphone-18-pro', 'ipad-pro-11'], '', [phone], [])
    expect(contents[1]).toEqual({ ...phone, screen: 'ipad-pro-11' })
  })

  it('lo que no coincide se reparte en orden y conserva su posición y espera, pero se captura de nuevo', () => {
    const { contents, spare } = placeContents(['desktop'], site, [laptop, phone], [])
    expect(contents).toEqual([{ ...laptop, screen: 'desktop', capture: null }])
    expect(spare).toEqual([phone])
  })

  it('una Imagen propia no se captura de nuevo al cambiar de pantalla', () => {
    const { contents } = placeContents(['desktop'], '', [phone], [])
    expect(contents[0]).toEqual({ ...phone, screen: 'desktop' })
  })

  it('una imagen que se quedó sin Escena vuelve cuando hay otra de su pantalla', () => {
    const one = placeContents(['macbook-pro-14'], site, [laptop, phone], [])
    const three = placeContents(['macbook-pro-14', 'ipad-pro-11', 'iphone-18-pro'], site, one.contents, one.spare)
    expect(three.contents[2]).toEqual(phone)
    expect(three.spare).toEqual([])
  })

  it('una Captura que se quedó sin Escena se pide otra vez: el sitio puede haber cambiado', () => {
    const { spare } = placeContents(['iphone-18-pro'], site, [laptop, phone], [])
    expect(spare).toEqual([{ ...laptop, capture: null }])
  })

  it('una imagen recordada no ocupa una pantalla de otro tipo', () => {
    const { contents, spare } = placeContents(['macbook-pro-14', 'ipad-pro-11'], site, [laptop], [phone])
    expect(contents[1]!.source).toBe('main')
    expect(spare).toEqual([phone])
  })
})

it.each(includedTemplates)('$name se convierte en una Composición que se puede guardar', ({ template }) => {
  const capture = { id: IMAGES.capture, topColor: '#ffffff', palette: [] }
  const document = fromTemplate(template, 'https://www.ejemplo.com/', { 'macbook-pro-14': capture, 'iphone-18-pro': capture, 'ipad-pro-11': capture, 'desktop': capture })
  expect(documentSchema.parse(document)).toEqual(document)
  expect(document.scenes.every(s => s.capture === capture && s.address === 'ejemplo.com')).toBe(true)
  expect(toTemplate(document)).toEqual(template)
})
