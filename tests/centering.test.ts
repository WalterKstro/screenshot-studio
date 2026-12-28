import { describe, expect, it } from 'vitest'
import { centerBy, corners, dragBy, guides, limitBy, resizeScenes, scaleFrom, stepBy, visibleCenter, type Placed } from '../shared/centering'
import { angles, defaultFrame, SCALE_LIMITS, sceneWidth, SIZE_LIMITS, sizes } from '../shared/composition'
import { deviceIds, type DeviceId, type Frame } from '../shared/frames'
import { includedTemplates } from '../shared/templates'

const size = { width: 1600, height: 900 }
const flat = { x: 0, y: 0, z: 0 }
const device = (id: DeviceId): Frame => ({ type: 'device', device: id, style: 'realistic' })
const place = (x: number, y: number, more: Partial<Placed> = {}): Placed => ({ frame: device('iphone-18-pro'), x, y, scale: 0.5, rotate: flat, ...more })
const moved = (scenes: Placed[], by: { x: number, y: number }) => scenes.map(s => ({ ...s, x: s.x + by.x, y: s.y + by.y }))

describe('Centro visible', () => {
  const frames = [defaultFrame('none'), defaultFrame('browser'), ...deviceIds.map(device)]
  it.each(frames)('de frente coincide con la posición: $type $device', (frame) => {
    const center = visibleCenter([place(800, 450, { frame })], size)
    expect(center.x).toBeCloseTo(800, 6)
    expect(center.y).toBeCloseTo(450, 6)
  })

  // Medido en los píxeles opacos de los archivos realistas, no con este código
  it.each([
    ['macbook-pro-14', 'Hacia la izquierda', 40.2, 3.4],
    ['macbook-pro-14', 'Hacia la derecha', -40.2, 3.4],
    ['macbook-pro-14', 'Recostado', 73.1, 64],
    ['imac-24', 'Hacia la izquierda', 21.7, -4.7],
    ['imac-24', 'Recostado', -2.5, -0.8],
    ['ipad-pro-11', 'Hacia la izquierda', 29.2, 2.7],
    ['ipad-pro-11', 'Recostado', 23.3, 49.9],
    ['iphone-18-pro', 'Hacia la izquierda', 1.5, 5.9],
    ['iphone-18-pro', 'Recostado', 17.3, 30.5],
  ] as const)('%s, %s: sigue a lo que se ve', (id, angle, x, y) => {
    const rotate = angles.find(a => a.name === angle)!.rotate
    const center = visibleCenter([place(800, 450, { frame: device(id), scale: 1, rotate })], size)
    expect(Math.abs(center.x - 800 - x)).toBeLessThan(3)
    expect(Math.abs(center.y - 450 - y)).toBeLessThan(3)
  })

  it('el del Conjunto es el punto medio del bloque, no el promedio de las Escenas', () => {
    const scenes = [place(400, 450), place(500, 450), place(1000, 450)]
    expect(visibleCenter(scenes, size).x).toBeCloseTo(700, 6)
  })

  it('con una inclinación que la perspectiva no puede dibujar, usa la posición', () => {
    const tall = { width: 2400, height: 2400 }
    const scene = place(1200, 1200, { frame: device('macbook-pro-14'), scale: 3, rotate: { x: 60, y: 60, z: 45 } })
    expect(visibleCenter([scene], tall)).toEqual({ x: 1200, y: 1200 })
  })
})

describe('al arrastrar', () => {
  it('cerca del centro de la Composición se pega, cada eje por su cuenta', () => {
    expect(dragBy([place(700, 300)], 0, size, { x: 95, y: 60 }, 8)).toEqual({ x: 100, y: 60 })
  })
  it('lejos del centro sigue al mouse', () => {
    expect(dragBy([place(700, 300)], 0, size, { x: 90, y: 60 }, 8)).toEqual({ x: 90, y: 60 })
  })
  it('sin imán puede quedarse a un paso del centro', () => {
    expect(dragBy([place(700, 300)], 0, size, { x: 99, y: 0 }, 0)).toEqual({ x: 99, y: 0 })
  })
  it('se alinea con el centro de otra Escena', () => {
    expect(dragBy([place(300, 300), place(1200, 620)], 0, size, { x: 0, y: 315 }, 8)).toEqual({ x: 0, y: 320 })
  })
  it('entre dos centros cercanos gana el más próximo', () => {
    const scenes = [place(300, 300), place(1200, 460)]
    expect(dragBy(scenes, 0, size, { x: 0, y: 158 }, 8).y).toBe(160)
    expect(dragBy(scenes, 0, size, { x: 0, y: 152 }, 8).y).toBe(150)
  })
  it('a la misma distancia gana la Composición', () => {
    expect(dragBy([place(300, 300), place(1200, 460)], 0, size, { x: 0, y: 155 }, 8).y).toBe(150)
  })
  it('una Escena inclinada se centra por lo que se ve', () => {
    const scenes = [place(700, 300, { frame: device('macbook-pro-14'), scale: 1, rotate: angles[1]!.rotate })]
    const before = visibleCenter(scenes, size)
    const by = dragBy(scenes, 0, size, { x: 797 - before.x, y: 0 }, 8)
    expect(Math.abs(visibleCenter(moved(scenes, by), size).x - 800)).toBeLessThanOrEqual(0.5)
  })
  it('el Conjunto se pega al centro de la Composición y no a sus propias Escenas', () => {
    const scenes = [place(400, 300), place(900, 300)]
    expect(dragBy(scenes, 'group', size, { x: 146, y: 20 }, 8)).toEqual({ x: 150, y: 20 })
  })
})

describe('con las flechas', () => {
  it('se detiene en el centro si el paso lo cruza', () => {
    expect(stepBy([place(799, 300)], 0, size, { x: 2, y: 0 })).toEqual({ x: 1, y: 0 })
    expect(stepBy([place(810, 300)], 0, size, { x: -20, y: 0 })).toEqual({ x: -10, y: 0 })
  })
  it('sale del centro sin quedarse atrapada', () => {
    expect(stepBy([place(800, 300)], 0, size, { x: 2, y: 0 })).toEqual({ x: 2, y: 0 })
  })
  it('se detiene en el primero de los centros que cruza', () => {
    expect(stepBy([place(300, 440), place(1200, 445)], 0, size, { x: 0, y: 20 })).toEqual({ x: 0, y: 5 })
  })
  it('no cambia el otro eje', () => {
    expect(stepBy([place(300, 451)], 0, size, { x: 2, y: 0 })).toEqual({ x: 2, y: 0 })
  })
})

describe('con los botones', () => {
  it('centra solo el eje pedido', () => {
    expect(centerBy([place(700, 300)], 0, size, ['x'])).toEqual({ x: 100, y: 0 })
  })
  it('centra el Conjunto en los dos ejes', () => {
    const scenes = [place(400, 300), place(900, 400)]
    const by = centerBy(scenes, 'group', size, ['x', 'y'])
    expect(visibleCenter(moved(scenes, by), size)).toEqual({ x: 800, y: 450 })
  })
})

describe('Guías', () => {
  it('cruzan toda la Composición cuando la Escena está en su centro', () => {
    expect(guides([place(800, 450)], 0, size)).toEqual([
      { axis: 'x', target: 'composition', at: 800, from: 0, to: 900 },
      { axis: 'y', target: 'composition', at: 450, from: 0, to: 1600 },
    ])
  })
  it('no hay ninguna si no coincide', () => expect(guides([place(801, 448)], 0, size)).toEqual([]))
  it('van de una Escena a la otra cuando están alineadas entre sí', () => {
    const [guide, ...rest] = guides([place(300, 620), place(1200, 620)], 0, size)
    expect(rest).toEqual([])
    expect(guide).toMatchObject({ axis: 'y', target: 'scene', at: 620 })
    expect(guide!.from).toBeLessThan(300)
    expect(guide!.from).toBeGreaterThan(0)
    expect(guide!.to).toBeGreaterThan(1200)
    expect(guide!.to).toBeLessThan(1600)
  })
  it('si además es el centro de la Composición, solo se ve esa', () => {
    const found = guides([place(300, 450), place(1200, 450)], 0, size)
    expect(found.map(g => g.target)).toEqual(['composition'])
  })
  it('del Conjunto solo señalan el centro de la Composición', () => {
    expect(guides([place(400, 620), place(1200, 620)], 'group', size)).toEqual([
      { axis: 'x', target: 'composition', at: 800, from: 0, to: 900 },
    ])
  })
  it('aparecen siempre que el imán o un botón centran, aunque la posición se redondee', () => {
    for (const { rotate } of angles) {
      for (const id of deviceIds) {
        const scenes = [place(700, 300, { frame: device(id), scale: 0.83, rotate })]
        const by = centerBy(scenes, 0, size, ['x', 'y'])
        expect(guides(moved(scenes, by), 0, size)).toHaveLength(2)
      }
    }
  })
})

describe('al cambiar el Tamaño', () => {
  const portrait = { width: 1080, height: 1920 }
  const pair = includedTemplates.find(t => t.id === 'laptop-phone')!.template.scenes
  const resized = (scenes: Placed[], from: typeof size, to: typeof size) => {
    const next = resizeScenes(scenes, from, to)
    return scenes.map((s, i) => ({ ...s, ...next[i]! }))
  }
  /** Esquinas de lo que ocupan las Escenas */
  const box = (scenes: Placed[], at: typeof size) => {
    const all = scenes.flatMap(s => corners(s, at))
    return { left: Math.min(...all.map(p => p.x)), right: Math.max(...all.map(p => p.x)), top: Math.min(...all.map(p => p.y)), bottom: Math.max(...all.map(p => p.y)) }
  }

  it('las Escenas conservan su proporción entre sí', () => {
    const ratio = (scenes: Placed[], at: typeof size) => sceneWidth(scenes[1]!, at) / sceneWidth(scenes[0]!, at)
    for (const to of sizes) expect(ratio(resized(pair, size, to), to)).toBeCloseTo(ratio(pair, size), 6)
  })
  it('el Conjunto sigue ocupando la misma parte de la imagen, medida en el lado más justo', () => {
    const filled = (scenes: Placed[], at: typeof size) => {
      const { left, right, top, bottom } = box(scenes, at)
      return Math.max((right - left) / at.width, (bottom - top) / at.height)
    }
    for (const to of sizes) expect(filled(resized(pair, size, to), to), to.name).toBeCloseTo(filled(pair, size), 2)
  })
  it('nada de las Plantillas incluidas se sale, y al volver quedan como estaban', () => {
    for (const { name, template } of includedTemplates) {
      for (const to of sizes) {
        const there = resized(template.scenes, size, to)
        const { left, right, top, bottom } = box(there, to)
        expect(Math.min(left, top, to.width - right, to.height - bottom), `${name} en ${to.name}`).toBeGreaterThanOrEqual(0)
        resized(there, to, size).forEach((s, i) => {
          const original = template.scenes[i]!
          expect(Math.abs(s.x - original.x), `${name} en ${to.name}`).toBeLessThanOrEqual(1)
          expect(Math.abs(s.y - original.y), `${name} en ${to.name}`).toBeLessThanOrEqual(1)
          expect(s.scale / original.scale, `${name} en ${to.name}`).toBeCloseTo(1, 2)
        })
      }
    }
  })
  it('lo que salía por un borde sigue saliendo', () => {
    const cut = [place(800, 900, { frame: device('macbook-pro-14'), scale: 1.2 })]
    expect(box(cut, size).bottom).toBeGreaterThan(size.height)
    expect(box(resized(cut, size, portrait), portrait).top).toBeLessThan(portrait.height)
    expect(visibleCenter(resized(cut, size, portrait), portrait).y).toBeCloseTo(portrait.height, 0)
  })
  it('la Escala no sale de sus límites, ni en los Tamaños extremos', () => {
    const wide = { width: SIZE_LIMITS.max, height: SIZE_LIMITS.min }
    const tall = { width: SIZE_LIMITS.min, height: SIZE_LIMITS.max }
    for (const scale of [SCALE_LIMITS.min, 1, SCALE_LIMITS.max]) {
      for (const to of [wide, tall]) {
        for (const s of resizeScenes([place(400, 450, { scale }), place(900, 450, { frame: device('macbook-pro-14'), scale })], size, to)) {
          expect(s.scale).toBeGreaterThanOrEqual(SCALE_LIMITS.min)
          expect(s.scale).toBeLessThanOrEqual(SCALE_LIMITS.max)
        }
      }
    }
  })
})

describe('sin perder Escenas', () => {
  const visible = (s: Placed) => {
    const all = corners(s, size)
    const span = (axis: 'x' | 'y', end: number) => Math.min(end, Math.max(...all.map(p => p[axis]))) - Math.max(0, Math.min(...all.map(p => p[axis])))
    return Math.min(span('x', size.width), span('y', size.height))
  }
  it.each([[5000, 0], [-5000, 0], [0, 5000], [0, -5000], [5000, 5000]])('al llevarla %i, %i queda una parte dentro', (x, y) => {
    for (const { rotate } of angles) {
      const scenes = [place(800, 450, { rotate })]
      expect(visible(moved(scenes, limitBy(scenes, 0, size, { x, y }))[0]!)).toBeGreaterThan(30)
    }
  })
  it('no estorba mientras se vea lo suficiente', () => {
    expect(limitBy([place(800, 450)], 0, size, { x: 700, y: -300 })).toEqual({ x: 700, y: -300 })
  })
  it('con el Conjunto no se pierde ninguna de sus Escenas', () => {
    const scenes = [place(300, 450, { scale: 0.2 }), place(1200, 450)]
    for (const s of moved(scenes, limitBy(scenes, 'group', size, { x: -3000, y: 0 }))) expect(visible(s)).toBeGreaterThan(30)
  })
  it('una que ya estaba fuera vuelve al moverla', () => {
    const scenes = [place(3000, 450)]
    expect(visible(moved(scenes, limitBy(scenes, 0, size, { x: 2, y: 0 }))[0]!)).toBeGreaterThan(30)
  })
})

describe('al escalar desde una esquina', () => {
  it('sigue al puntero: al doble de distancia del centro, el doble de Escala', () => {
    const scene = place(800, 450)
    expect(scaleFrom(scene, size, { x: 900, y: 550 }, { x: 1000, y: 650 })).toEqual({ x: 800, y: 450, scale: 1 })
  })
  it('una Escena inclinada conserva su Centro visible', () => {
    for (const { rotate } of angles) {
      const scene = place(700, 400, { frame: device('macbook-pro-14'), scale: 0.8, rotate })
      const before = visibleCenter([scene], size)
      const after = visibleCenter([{ ...scene, ...scaleFrom(scene, size, { x: 900, y: 600 }, { x: 1000, y: 700 }) }], size)
      expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(0.5)
    }
  })
  it('se detiene en los límites', () => {
    expect(scaleFrom(place(800, 450), size, { x: 810, y: 450 }, { x: 1600, y: 450 }).scale).toBe(SCALE_LIMITS.max)
    expect(scaleFrom(place(800, 450), size, { x: 1200, y: 450 }, { x: 800, y: 450 }).scale).toBe(SCALE_LIMITS.min)
  })
  it('las esquinas rodean a la Escena, en orden y con su ángulo', () => {
    const [a, b, c, d] = corners(place(800, 450), size)
    expect(a!.x).toBeCloseTo(d!.x, 6)
    expect(a!.y).toBeCloseTo(b!.y, 6)
    expect(c!.x).toBeGreaterThan(a!.x)
    expect(c!.y).toBeGreaterThan(a!.y)
    const turned = corners(place(800, 450, { rotate: { x: 0, y: 0, z: 90 } }), size)
    expect(turned[0]!.x).toBeGreaterThan(800)
    expect(turned[0]!.y).toBeLessThan(450)
  })
})
