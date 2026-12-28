import { PERSPECTIVE, SCALE_LIMITS, sceneWidth, type Composition, type DraftScene } from './composition'
import { frameGeometry } from './frames'

// Colocar Escenas por lo que se ve de ellas: centrar, escalar y no perderlas. Todo en píxeles de la Composición.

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

/** Lleva puntos de una Escena, medidos desde su centro, a donde se ven con el ángulo que le da CompositionView. */
function project(points: Point[], scene: Placed): Point[] {
  const [sinX, cosX, sinY, cosY, sinZ, cosZ] = [scene.rotate.x, scene.rotate.y, scene.rotate.z]
    .flatMap(degrees => [Math.sin(degrees * Math.PI / 180), Math.cos(degrees * Math.PI / 180)]) as [number, number, number, number, number, number]
  const turned = points.map((p) => {
    const x = p.x * cosZ - p.y * sinZ
    const y = p.x * sinZ + p.y * cosZ
    const z = -x * sinY
    return { x: x * cosY, y: y * cosX - z * sinX, z: y * sinX + z * cosX }
  })
  // Una esquina que llega hasta quien mira no tiene un lugar en la imagen: se usa la posición
  const visible = turned.every(p => p.z < PERSPECTIVE * 0.9)
  return turned.map(({ x, y, z }) => {
    const near = visible ? PERSPECTIVE / (PERSPECTIVE - z) : 0
    return { x: scene.x + x * near, y: scene.y + y * near }
  })
}

/** Caja de lo que se ve de una Escena. */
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
  return bounds(project(outline, scene))
}

/** Las cuatro esquinas del rectángulo de una Escena, desde arriba a la izquierda y en el sentido del reloj. */
export function corners(scene: Placed, size: Size, margin = 0): Point[] {
  const g = frameGeometry(scene.frame)
  const width = sceneWidth(scene, size)
  const [x, y] = [width / 2 + margin, width * g.height / g.width / 2 + margin]
  return project([{ x: -x, y: -y }, { x, y: -y }, { x, y }, { x: -x, y }], scene)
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

/** Lo que siempre queda dentro de la imagen de una Escena que se lleva hacia fuera. */
const REACHABLE = 48

/** El mismo movimiento, sin que ninguna Escena se pierda fuera de la imagen. */
export function limitBy(scenes: Placed[], moving: Moving, size: Size, by: Point): Point {
  const boxes = (moving === 'group' ? scenes : [scenes[moving]!]).map(s => sceneBounds(s, size))
  const limit = (axis: Axis) => {
    const end = axis === 'x' ? size.width : size.height
    // Una más pequeña que eso se queda entera
    const keep = boxes.map(({ min, max }) => Math.min(REACHABLE, max[axis] - min[axis]))
    const least = Math.ceil(Math.max(...boxes.map((b, i) => keep[i]! - b.max[axis])))
    const most = Math.floor(Math.min(...boxes.map((b, i) => end - keep[i]! - b.min[axis])))
    // Con una ya perdida a cada lado no hay un movimiento que sirva a las dos
    return least > most ? by[axis] : Math.min(most, Math.max(least, by[axis])) + 0
  }
  return { x: limit('x'), y: limit('y') }
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** Escalar llevando un punto de la Escena de un lugar a otro. Su Centro visible no se mueve. */
export function scaleFrom(scene: Placed, size: Size, from: Point, to: Point) {
  const center = visibleCenter([scene], size)
  const distance = (p: Point) => Math.hypot(p.x - center.x, p.y - center.y)
  const scale = clamp(Math.round(scene.scale * distance(to) / Math.max(1, distance(from)) * 100) / 100, SCALE_LIMITS.min, SCALE_LIMITS.max)
  // Con perspectiva, el Centro visible se separa del eje al crecer
  const now = visibleCenter([{ ...scene, scale }], size)
  return { scale, x: Math.round(scene.x + center.x - now.x), y: Math.round(scene.y + center.y - now.y) }
}

/** Vueltas que bastan para que la perspectiva no desvíe el resultado */
const TURNS = 4

/**
 * Las mismas Escenas en otro Tamaño, como un solo bloque: conservan su proporción, el Conjunto ocupa la misma
 * parte del lado más justo y su Centro visible queda en el mismo lugar relativo. Por eso ir y volver no cambia nada.
 */
export function resizeScenes(scenes: Placed[], from: Size, to: Size) {
  const measure = (at: Size, placed: Placed[]) => {
    const b = groupBounds(placed, at)
    return { center: middle(b), filled: Math.max((b.max.x - b.min.x) / at.width, (b.max.y - b.min.y) / at.height) }
  }
  const before = measure(from, scenes)
  const center = { x: before.center.x / from.width * to.width, y: before.center.y / from.height * to.height }
  // Escala que conserva el ancho de cada Escena en píxeles
  const same = scenes.map(s => sceneWidth(s, from) / sceneWidth({ ...s, scale: 1 }, to))
  const least = Math.max(...same.map(scale => SCALE_LIMITS.min / scale))
  const most = Math.min(...same.map(scale => SCALE_LIMITS.max / scale))
  const at = (k: number, off: Point) => scenes.map((s, i) => ({
    ...s,
    scale: clamp(same[i]! * k, SCALE_LIMITS.min, SCALE_LIMITS.max),
    x: center.x + (s.x - before.center.x) * k + off.x,
    y: center.y + (s.y - before.center.y) * k + off.y,
  }))

  let k = 1
  let off = { x: 0, y: 0 }
  for (let i = 0; i < TURNS; i++) {
    k = Math.max(least, Math.min(most, k * before.filled / measure(to, at(k, off)).filled))
    const now = measure(to, at(k, off)).center
    off = { x: off.x + center.x - now.x, y: off.y + center.y - now.y }
  }
  return at(k, off).map(({ x, y, scale }) => ({ x: Math.round(x), y: Math.round(y), scale }))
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
