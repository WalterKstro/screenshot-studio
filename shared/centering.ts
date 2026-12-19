import { PERSPECTIVE, sceneWidth, type Composition, type DraftScene } from './composition'
import { frameGeometry } from './frames'

// Centrar Escenas por lo que se ve de ellas. Todo en píxeles de la Composición.

export type Placed = Pick<DraftScene, 'frame' | 'x' | 'y' | 'scale' | 'rotate'>
/** Lo que se mueve: una Escena, por su índice, o el Conjunto */
export type Moving = number | 'group'
export type Axis = 'x' | 'y'
export type Guide = {
  /** Eje en el que coinciden los centros: con `x`, la línea es vertical */
  axis: Axis
  target: 'composition' | 'scene'
  at: number
  /** Extremos de la línea, sobre el otro eje */
  from: number
  to: number
}
type Point = { x: number, y: number }
type Size = Composition['size']
type Bounds = { min: Point, max: Point }

const AXES: Axis[] = ['x', 'y']
// Las posiciones son enteras: nada puede quedar a más de medio píxel de su centro
const CENTERED = 0.5 + 1e-6
/** Pasos con los que se sigue cada esquina redondeada */
const ARC = 6

function bounds(points: Point[]): Bounds {
  const xs = points.map(p => p.x)
  const ys = points.map(p => p.y)
  return { min: { x: Math.min(...xs), y: Math.min(...ys) }, max: { x: Math.max(...xs), y: Math.max(...ys) } }
}
const middle = ({ min, max }: Bounds): Point => ({ x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 })

/** Caja de lo que se ve de una Escena, con el mismo ángulo que le da CompositionView. */
function sceneBounds(scene: Placed, size: Size): Bounds {
  const g = frameGeometry(scene.frame)
  const k = sceneWidth(scene, size) / g.width
  const outline = g.body.flatMap(({ x, y, width, height, radius }) => [0, 1, 2, 3].flatMap((corner) => {
    const right = corner === 0 || corner === 3
    const bottom = corner < 2
    return Array.from({ length: ARC + 1 }, (_, i) => {
      const angle = (corner + i / ARC) * Math.PI / 2
      return {
        x: ((right ? x + width - radius : x + radius) + radius * Math.cos(angle) - g.width / 2) * k,
        y: ((bottom ? y + height - radius : y + radius) + radius * Math.sin(angle) - g.height / 2) * k,
      }
    })
  }))

  const [sinX, cosX, sinY, cosY, sinZ, cosZ] = [scene.rotate.x, scene.rotate.y, scene.rotate.z]
    .flatMap(degrees => [Math.sin(degrees * Math.PI / 180), Math.cos(degrees * Math.PI / 180)]) as [number, number, number, number, number, number]
  const turned = outline.map((p) => {
    const x = p.x * cosZ - p.y * sinZ
    const y = p.x * sinZ + p.y * cosZ
    const z = -x * sinY
    return { x: x * cosY, y: y * cosX - z * sinX, z: y * sinX + z * cosX }
  })
  // Una esquina que llega hasta quien mira no tiene un lugar en la imagen: se usa la posición
  const visible = turned.every(p => p.z < PERSPECTIVE * 0.9)
  return bounds(turned.map(({ x, y, z }) => {
    const near = visible ? PERSPECTIVE / (PERSPECTIVE - z) : 0
    return { x: scene.x + x * near, y: scene.y + y * near }
  }))
}

const groupBounds = (scenes: Placed[], size: Size) => bounds(scenes.flatMap((s) => {
  const { min, max } = sceneBounds(s, size)
  return [min, max]
}))

/** Centro visible de una Escena, o de varias como un solo bloque. */
export const visibleCenter = (scenes: Placed[], size: Size): Point => middle(groupBounds(scenes, size))

/** Centro de lo que se mueve y centros con los que puede coincidir; el primero es el de la Composición. */
function centers(scenes: Placed[], moving: Moving, size: Size) {
  const others = moving === 'group' ? [] : scenes.filter((_, i) => i !== moving)
  return {
    own: visibleCenter(moving === 'group' ? scenes : [scenes[moving]!], size),
    targets: [{ x: size.width / 2, y: size.height / 2 }, ...others.map(s => visibleCenter([s], size))],
  }
}

// Sumar 0 evita el -0
const whole = (by: Point): Point => ({ x: Math.round(by.x) + 0, y: Math.round(by.y) + 0 })

// Las tres funciones siguientes devuelven cuánto hay que mover, siempre en píxeles enteros

/** Arrastrar: a menos de `reach` de un centro, se pega a él. */
export function dragBy(scenes: Placed[], moving: Moving, size: Size, by: Point, reach: number): Point {
  const { own, targets } = centers(scenes, moving, size)
  const snap = (axis: Axis) => {
    let best = by[axis]
    let distance = reach
    for (const target of targets) {
      const needed = target[axis] - own[axis]
      const away = Math.abs(needed - by[axis])
      // El margen hace que un empate se quede con el primero, que es la Composición
      if (away < distance - 1e-6) [best, distance] = [needed, away]
    }
    return best
  }
  return whole({ x: snap('x'), y: snap('y') })
}

/** Un paso con las flechas: se detiene en el primer centro que cruce. */
export function stepBy(scenes: Placed[], moving: Moving, size: Size, by: Point): Point {
  const { own, targets } = centers(scenes, moving, size)
  const stop = (axis: Axis) => {
    const crossed = targets
      .map(t => t[axis] - own[axis])
      .filter(needed => Math.abs(needed) > CENTERED && needed * by[axis] > 0 && Math.abs(needed) < Math.abs(by[axis]))
    return crossed.length ? Math.min(...crossed.map(Math.abs)) * Math.sign(by[axis]) : by[axis]
  }
  return whole({ x: stop('x'), y: stop('y') })
}

/** Llevar al centro de la Composición, en los ejes pedidos. */
export function centerBy(scenes: Placed[], moving: Moving, size: Size, axes: Axis[]): Point {
  const { own, targets } = centers(scenes, moving, size)
  const needed = (axis: Axis) => (axes.includes(axis) ? targets[0]![axis] - own[axis] : 0)
  return whole({ x: needed('x'), y: needed('y') })
}

/** Las Guías que corresponden a cómo está colocado todo: como mucho una por eje. */
export function guides(scenes: Placed[], moving: Moving, size: Size): Guide[] {
  const { own, targets } = centers(scenes, moving, size)
  return AXES.flatMap((axis): Guide[] => {
    const meets = (target: Point) => Math.abs(target[axis] - own[axis]) <= CENTERED
    const across = axis === 'x' ? 'y' : 'x'
    if (meets(targets[0]!)) {
      return [{ axis, target: 'composition', at: targets[0]![axis], from: 0, to: axis === 'x' ? size.height : size.width }]
    }
    const aligned = scenes.filter((s, i) => i !== moving && moving !== 'group' && meets(visibleCenter([s], size)))
    if (!aligned.length) return []
    const { min, max } = groupBounds([scenes[moving as number]!, ...aligned], size)
    return [{ axis, target: 'scene', at: own[axis], from: min[across], to: max[across] }]
  })
}
