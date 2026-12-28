import { describe, expect, it } from 'vitest'
import { allowFrames, backgroundSchema, backgroundStyle, compositionName, compositionSchema, defaultFrame, documentSchema, exportSchema, gradients, keepBackground, newGradient, reshapeGradient, sceneWidth, solids, type Background, type Composition, type KeptBackgrounds } from '../shared/composition'
import { deviceIds, devices, frameGeometry, viewportOf, viewports, type Frame } from '../shared/frames'
import { normalizeUrl, parseUrls } from '../shared/url'
import { documentExample } from './example'

const id = '7f6f3f6e-5f5b-4a52-9d3c-0d5c1c8c1a11'
const compose = (background: Background, frame: Frame = defaultFrame('device')): Composition => ({
  size: { width: 1600, height: 900 },
  background,
  scenes: [{ capture: { id, topColor: '#0a0a0a' }, address: 'x.com', frame, x: 800, y: 450, scale: 1, rotate: { x: 8, y: -20, z: 2 }, shadow: 50 }],
})
const ok = (c: unknown) => compositionSchema.safeParse(c).success
const frames: Frame[] = [defaultFrame('none'), defaultFrame('browser'), ...deviceIds.map(device => ({ type: 'device', device, style: 'generic' }) as const)]

describe('composición', () => {
  it('acepta cada tipo de fondo y de marco', () => {
    const backgrounds: Background[] = [
      { type: 'solid', color: solids[0]! }, newGradient('linear', ...gradients[0]!), newGradient('radial', ...gradients[0]!),
      { type: 'texture', pattern: 'grain', color: '#ffffff' }, { type: 'image', id }, { type: 'transparent' },
    ]
    for (const b of backgrounds) expect(ok(compose(b))).toBe(true)
    for (const f of frames) expect(ok(compose({ type: 'transparent' }, f))).toBe(true)
  })
  it('no se exporta sin Captura', () => {
    const c = compose({ type: 'transparent' })
    expect(ok({ ...c, scenes: [{ ...c.scenes[0], capture: null }] })).toBe(false)
    expect(ok({ ...c, scenes: [] })).toBe(false)
  })
  it('rechaza CSS disfrazado de color y tamaños fuera de rango', () => {
    const color = '#ffffff;background:url(http://x.test)'
    for (const b of [{ type: 'solid', color }, { type: 'texture', pattern: 'dots', color }, { type: 'gradient', from: color, to: '#ffffff', angle: 1 }, { type: 'image', id: '../x' }]) {
      expect(ok(compose(b as Background))).toBe(false)
    }
    expect(ok({ ...compose({ type: 'transparent' }), size: { width: 20_000, height: 900 } })).toBe(false)
  })
  it('JPG no admite fondo transparente', () => {
    const allowed = (format: string, b: Background) => exportSchema.safeParse({ composition: compose(b), format, scale: 2 }).success
    expect(allowed('jpeg', { type: 'transparent' })).toBe(false)
    expect(allowed('webp', { type: 'transparent' })).toBe(true)
    expect(allowed('jpeg', { type: 'solid', color: '#ffffff' })).toBe(true)
  })
})

describe('degradado', () => {
  const css = (b: Background) => backgroundStyle(b, n => `${n}px`).background
  const radial = { ...newGradient('radial', '#ffffff', '#000000'), focusX: 20, focusY: 80, reach: 60 }

  it('lo guardado antes de que hubiera radiales se abre como lineal', () => {
    const old = { type: 'gradient', from: '#ffffff', to: '#000000', angle: 90 }
    expect(backgroundSchema.parse(old)).toEqual({ ...old, shape: 'linear' })
  })
  it('un radial conserva su Foco y su Alcance al validarse', () => expect(backgroundSchema.parse(radial)).toEqual(radial))
  it('rechaza un Foco fuera de la Composición y un Alcance fuera de rango', () => {
    for (const wrong of [{ focusX: -1 }, { focusX: 101 }, { focusY: -1 }, { focusY: 101 }, { reach: 9 }, { reach: 151 }, { from: 'red' }, { shape: 'conic' }]) {
      expect(backgroundSchema.safeParse({ ...radial, ...wrong }).success).toBe(false)
    }
  })
  it('el lineal se dibuja en su dirección', () =>
    expect(css({ ...newGradient('linear', '#ffffff', '#000000'), angle: 90 })).toBe('linear-gradient(90deg, #ffffff, #000000)'))
  it('el radial es un círculo desde su Foco, y el Alcance se mide hasta la esquina más lejana', () =>
    expect(css(radial)).toBe('radial-gradient(circle farthest-corner at 20% 80%, #ffffff, #000000 60%)'))

  it('cambiar de forma conserva los colores', () =>
    expect(reshapeGradient(radial, 'linear', {})).toEqual(newGradient('linear', '#ffffff', '#000000')))
  it('al volver a una forma se recupera su ajuste, con los colores de ahora', () => {
    const kept: KeptBackgrounds = {}
    keepBackground(kept, radial)
    const linear = { ...reshapeGradient(radial, 'linear', kept), from: '#ff0000' }
    expect(reshapeGradient(linear, 'radial', kept)).toEqual({ ...radial, from: '#ff0000' })
  })
  it('lo recordado no cambia al seguir retocando el Fondo', () => {
    const kept: KeptBackgrounds = {}
    const now = { ...radial }
    keepBackground(kept, now)
    now.reach = 150
    expect(kept.gradient).toEqual(radial)
    expect(kept.radial).toEqual(radial)
  })
})

describe('documento guardado', () => {
  const document = documentExample()
  const scene = document.scenes[0]!
  it('conserva todo al validarse', () => expect(documentSchema.parse(document)).toEqual(document))
  it('los Elementos ocultos guardados antes de tener nombre se siguen abriendo', () => {
    const hidden = [{ selector: '#chat', name: 'Hola' }, { selector: '#aviso', name: '' }]
    const opened = documentSchema.parse({ ...document, scenes: [{ ...scene, hidden: [hidden[0], '#aviso'] }] })
    expect(opened.scenes[0]!.hidden).toEqual(hidden)
  })
  it('acepta una Escena a medio capturar, que aún no se puede exportar', () => {
    const draft = { ...document, scenes: [{ ...scene, capture: null }] }
    expect(documentSchema.safeParse(draft).success).toBe(true)
    expect(ok(draft)).toBe(false)
  })
  it('rechaza colores e identificadores no válidos', () => {
    expect(documentSchema.safeParse({ ...document, backgroundImage: '../x' }).success).toBe(false)
    expect(documentSchema.safeParse({ ...document, scenes: [{ ...scene, capture: { ...scene.capture, palette: ['red;x'] } }] }).success).toBe(false)
  })
  it('sin marcos realistas, lo guardado pasa a genérico', () => {
    expect(allowFrames(document, false).scenes[0]!.frame).toMatchObject({ device: 'macbook-pro-14', style: 'generic' })
    expect(allowFrames(document, true)).toEqual(document)
  })
  it('se identifica por el sitio que muestra', () => {
    expect(compositionName(document)).toBe('ejemplo.com')
    expect(compositionName({ ...document, scenes: [{ ...scene, source: 'own', ownUrl: 'https://www.otro.com/a/' }] })).toBe('otro.com/a')
    expect(compositionName({ ...document, url: '', scenes: [{ ...scene, source: 'upload' }] })).toBe('Imagen propia')
  })
})

describe('marcos', () => {
  it.each(deviceIds)('la Captura de %s llena la pantalla sin estirarse', (device) => {
    const { screen, strip } = devices[device]
    const v = viewports[device]
    expect(v.width * v.density).toBe(screen.width)
    expect((v.height + strip) * v.density).toBe(screen.height)
  })
  it('cada marco cabe en cada proporción a tamaño 1', () => {
    for (const frame of frames) {
      for (const size of [{ width: 1600, height: 900 }, { width: 1400, height: 1400 }, { width: 600, height: 2000 }]) {
        const width = sceneWidth({ frame, scale: 1 }, size)
        const g = frameGeometry(frame)
        expect(width).toBeLessThan(size.width)
        expect(width * g.height / g.width).toBeLessThan(size.height)
      }
    }
  })
  it('ninguno y navegador comparten la captura de escritorio', () => {
    expect(viewportOf(defaultFrame('none'))).toBe(viewportOf(defaultFrame('browser')))
  })
})

describe('normalizeUrl', () => {
  it.each([
    ['nuxt.com', 'https://nuxt.com/'],
    ['  http://ejemplo.com/a?b=1 ', 'http://ejemplo.com/a?b=1'],
    ['ejemplo.com:8080/x', 'https://ejemplo.com:8080/x'],
    ['niño.es', 'https://xn--nio-8ma.es/'],
  ])('%s → %s', (input, output) => expect(normalizeUrl(input)).toBe(output))
  it.each(['', 'hola mundo', 'localhost:3000', 'file:///etc/passwd', 'javascript:alert(1)', 'ftp://a.com', 'https://u:p@a.com'])(
    'rechaza "%s"', input => expect(normalizeUrl(input)).toBeNull())
})

it('entiende varias direcciones pegadas de cualquier forma, y señala las que no lo son', () => {
  expect(parseUrls(' ejemplo.com\n\nhttps://ejemplo.com/ , otro.com/a\r\nhola\nftp://x.com')).toEqual({
    urls: ['https://ejemplo.com/', 'https://otro.com/a'],
    invalid: ['hola', 'ftp://x.com'],
  })
  expect(parseUrls(' \n ')).toEqual({ urls: [], invalid: [] })
})
