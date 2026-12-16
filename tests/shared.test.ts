import { describe, expect, it } from 'vitest'
import { backgrounds, captureViewport, compositionSchema, createComposition } from '../shared/composition'
import { normalizeUrl } from '../shared/url'

const capture = { id: '7f6f3f6e-5f5b-4a52-9d3c-0d5c1c8c1a11', topColor: '#0a0a0a' }

describe('composición', () => {
  it('la que crea el editor es válida para exportar con cada fondo', () => {
    for (const { value } of backgrounds) expect(compositionSchema.safeParse(createComposition(value, capture)).success).toBe(true)
  })
  it('no se exporta sin Captura', () => {
    expect(compositionSchema.safeParse(createComposition(backgrounds[0]!.value, null)).success).toBe(false)
  })
  it('rechaza CSS disfrazado de color', () => {
    const color = '#ffffff;background:url(http://x.test)'
    expect(compositionSchema.safeParse(createComposition({ type: 'solid', color }, capture)).success).toBe(false)
    expect(compositionSchema.safeParse(createComposition(backgrounds[0]!.value, { ...capture, topColor: 'red' })).success).toBe(false)
  })
  it('la Captura del MacBook llena la pantalla bajo el notch', () => {
    expect(captureViewport('macbook-pro-14')).toEqual({ width: 1512, height: 945 })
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
