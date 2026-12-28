import * as z from 'zod'
import { deviceIds, frameGeometry, type Frame } from './frames'
import { displayUrl } from './url'

const hex = z.string().regex(/^#[0-9a-f]{6}$/)
const imageId = z.uuid()

export const captureSchema = z.object({ id: imageId, topColor: hex })

export const patterns = { dots: 'Puntos', grid: 'Cuadrícula', lines: 'Líneas', waves: 'Ondas', grain: 'Grano' } as const
export type Pattern = keyof typeof patterns
const patternIds = Object.keys(patterns) as [Pattern, ...Pattern[]]

const percent = z.number().min(0).max(100)
export const REACH_LIMITS = { min: 10, max: 150 }
const gradientColors = { type: z.literal('gradient'), from: hex, to: hex }
const gradientSchema = z.union([
  // Lo guardado antes de que hubiera radiales no dice su forma
  z.object({ ...gradientColors, shape: z.literal('linear').default('linear'), angle: z.number().min(0).max(360) }),
  // El Foco va en porcentaje de la Composición: conserva su lugar relativo al cambiar el Tamaño
  z.object({ ...gradientColors, shape: z.literal('radial'), focusX: percent, focusY: percent, reach: z.number().min(REACH_LIMITS.min).max(REACH_LIMITS.max) }),
])

export const backgroundSchema = z.union([
  gradientSchema,
  z.object({ type: z.literal('solid'), color: hex }),
  z.object({ type: z.literal('texture'), pattern: z.enum(patternIds), color: hex }),
  z.object({ type: z.literal('image'), id: imageId }),
  z.object({ type: z.literal('transparent') }),
])

const radius = z.number().min(0).max(60)
const frameSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('none'), radius }),
  z.object({ type: z.literal('browser'), theme: z.enum(['light', 'dark']), showUrl: z.boolean(), radius }),
  z.object({ type: z.literal('device'), device: z.enum(deviceIds), style: z.enum(['realistic', 'generic']) }),
])

const coordinate = z.number().min(-5000).max(5000)
export const SCALE_LIMITS = { min: 0.1, max: 3 }
export const sceneSchema = z.object({
  capture: captureSchema,
  /** Texto de la barra del navegador */
  address: z.string().max(300),
  frame: frameSchema,
  /** Centro de la Escena, en píxeles de la Composición */
  x: coordinate,
  y: coordinate,
  /** 1 es el tamaño con el que el Marco cabe cómodo en la Composición */
  scale: z.number().min(SCALE_LIMITS.min).max(SCALE_LIMITS.max),
  rotate: z.object({ x: z.number().min(-60).max(60), y: z.number().min(-60).max(60), z: z.number().min(-180).max(180) }),
  shadow: z.number().min(0).max(100),
})

export const SIZE_LIMITS = { min: 400, max: 2400 }
const side = z.number().int().min(SIZE_LIMITS.min).max(SIZE_LIMITS.max)

export const compositionSchema = z.object({
  size: z.object({ width: side, height: side }),
  background: backgroundSchema,
  scenes: z.array(sceneSchema).min(1).max(3),
})

export const formats = { png: 'PNG', jpeg: 'JPG', webp: 'WebP' } as const
export type Format = keyof typeof formats

export const exportSchema = z.object({
  composition: compositionSchema,
  format: z.enum(Object.keys(formats) as [Format, ...Format[]]),
  scale: z.union([z.literal(1), z.literal(2)]),
}).refine(e => !(e.format === 'jpeg' && e.composition.background.type === 'transparent'))

const storedCapture = captureSchema.extend({
  /** Colores principales del sitio */
  palette: z.array(hex).max(8),
  /** Al sitio le quedaban imágenes por cargar */
  incomplete: z.boolean().optional(),
})
/** Selector con el que se vuelve a encontrar un Elemento oculto. Viene del sitio: solo se usa dentro de él */
export const hiddenSchema = z.string().min(1).max(1000)
export const MAX_HIDDEN = 20
/** Un Elemento oculto. Su nombre es texto del sitio: solo se muestra como texto. Vacío si no se le encontró uno */
export const hiddenElementSchema = z.object({ selector: hiddenSchema, name: z.string().max(100) })
const address = z.string().max(2000)

/** Lo que se guarda: la Composición y lo necesario para seguir editándola. */
export const documentSchema = compositionSchema.extend({
  /** Dirección principal; vacía si solo hay Imágenes propias */
  url: address,
  /** Última imagen de Fondo, aunque ahora se use otro tipo: permite volver a ella */
  backgroundImage: imageId.nullable(),
  format: z.enum(Object.keys(formats) as [Format, ...Format[]]),
  scale: z.union([z.literal(1), z.literal(2)]),
  scenes: z.array(sceneSchema.extend({
    /** null si se guardó mientras se capturaba: se captura al reabrir */
    capture: storedCapture.nullable(),
    /** De dónde sale la imagen: la dirección principal, una propia o un archivo */
    source: z.enum(['main', 'own', 'upload']),
    ownUrl: address,
    upload: storedCapture.nullable(),
    scroll: z.number().int().min(0).max(50_000),
    wait: z.number().min(0).max(15),
    /** Elementos ocultos. Lo guardado antes de que existieran no los tiene, y los primeros no tenían nombre */
    hidden: z.array(z.union([hiddenElementSchema, hiddenSchema.transform(selector => ({ selector, name: '' }))])).max(MAX_HIDDEN).default([]),
  })).min(1).max(3),
})

export type Capture = z.infer<typeof storedCapture>
export type HiddenElement = z.infer<typeof hiddenElementSchema>
export type CompositionDocument = z.infer<typeof documentSchema>
/** Una Composición guardada, como aparece en recientes */
export type SavedComposition = { id: string, updatedAt: number, document: CompositionDocument }
export type Background = z.infer<typeof backgroundSchema>
export type Gradient = z.infer<typeof gradientSchema>
export type GradientShape = Gradient['shape']
/** Último Fondo de cada tipo, y último Degradado de cada forma */
export type KeptBackgrounds = Partial<Record<Background['type'] | GradientShape, Background>>
export type Composition = z.infer<typeof compositionSchema>
export type Scene = Composition['scenes'][number]
export type Rotation = Scene['rotate']
/** Lo que se dibuja: en el editor una Escena puede estar esperando su Captura. */
export type DraftScene = Omit<Scene, 'capture'> & { capture: Scene['capture'] | null }
export type DraftComposition = Omit<Composition, 'scenes'> & { scenes: DraftScene[] }

export const sizes = [
  { name: '16:9', width: 1600, height: 900 },
  { name: '4:3', width: 1600, height: 1200 },
  { name: '1:1', width: 1400, height: 1400 },
  { name: '4:5', width: 1200, height: 1500 },
  { name: '9:16', width: 1080, height: 1920 },
  // La vista previa que muestran las redes y los chats al compartir una dirección
  { name: 'Enlace', width: 1200, height: 630 },
]

export const solids = ['#e4e6e8', '#d8cbb8', '#f2b8a0', '#a9c5a0', '#8fb3d9', '#3c4650', '#17191c', '#ffffff']
export const gradients: [string, string][] = [
  ['#f7b267', '#c8456b'], ['#7fd1c7', '#1f5f8b'], ['#d9c8f0', '#7c6bb8'], ['#c5d86d', '#2f6b4f'],
  ['#fbe4d0', '#e79a84'], ['#e9edf1', '#a9b6c4'], ['#4b5a78', '#151a26'], ['#4f46e5', '#db2777'],
]

export const angles: { name: string, rotate: Rotation }[] = [
  { name: 'De frente', rotate: { x: 0, y: 0, z: 0 } },
  { name: 'Hacia la izquierda', rotate: { x: 8, y: -20, z: 2 } },
  { name: 'Hacia la derecha', rotate: { x: 8, y: 20, z: -2 } },
  { name: 'Recostado', rotate: { x: 38, y: 0, z: -18 } },
]

export function newGradient(shape: GradientShape, from: string, to: string): Gradient {
  return shape === 'linear'
    ? { type: 'gradient', shape, from, to, angle: 135 }
    : { type: 'gradient', shape, from, to, focusX: 50, focusY: 50, reach: 100 }
}

/** Recuerda un Fondo por su tipo y, si es un Degradado, también por su forma. */
export function keepBackground(kept: KeptBackgrounds, b: Background) {
  kept[b.type] = { ...b }
  if (b.type === 'gradient') kept[b.shape] = { ...b }
}

/** El mismo Degradado con otra forma: conserva los colores y recupera el último ajuste de esa forma. */
export function reshapeGradient({ from, to }: Gradient, shape: GradientShape, kept: KeptBackgrounds): Gradient {
  const before = kept[shape]
  return before?.type === 'gradient' ? { ...before, from, to } : newGradient(shape, from, to)
}

/** Luminosidad percibida, de 0 a 1. */
export function lightness(color: string) {
  const [r, g, b] = [1, 3, 5].map(i => Number.parseInt(color.slice(i, i + 2), 16) / 255)
  return 0.299 * r! + 0.587 * g! + 0.114 * b!
}

/** Distancia desde la que se mira una Escena inclinada, en píxeles de la Composición. */
export const PERSPECTIVE = 2200

/** Ancho de la Escena en píxeles de la Composición. */
export function sceneWidth(scene: Pick<DraftScene, 'frame' | 'scale'>, size: Composition['size']) {
  const { width, height } = frameGeometry(scene.frame)
  return Math.min(size.width * 0.72 / width, size.height * 0.78 / height) * width * scene.scale
}

/** `u` convierte píxeles de la Composición en una longitud CSS. */
export function backgroundStyle(b: Background, u: (n: number) => string): Record<string, string> {
  switch (b.type) {
    case 'solid': return { background: b.color }
    case 'gradient': return {
      background: b.shape === 'linear'
        ? `linear-gradient(${b.angle}deg, ${b.from}, ${b.to})`
        : `radial-gradient(circle farthest-corner at ${b.focusX}% ${b.focusY}%, ${b.from}, ${b.to} ${b.reach}%)`,
    }
    case 'image':
    case 'transparent': return {}
  }
  const dark = lightness(b.color) < 0.5
  const ink = dark ? 'rgb(255 255 255 / 0.16)' : 'rgb(0 0 0 / 0.13)'
  const svg = (width: number, height: number, body: string) =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'>${body}</svg>`)}")`
  const [image, size] = {
    dots: [`radial-gradient(circle, ${ink} ${u(2.5)}, transparent ${u(3)})`, `${u(28)} ${u(28)}`],
    grid: [`linear-gradient(${ink} ${u(1.5)}, transparent 0), linear-gradient(90deg, ${ink} ${u(1.5)}, transparent 0)`, `${u(50)} ${u(50)}`],
    lines: [`repeating-linear-gradient(45deg, ${ink} 0 ${u(2)}, transparent ${u(2)} ${u(18)})`, 'auto'],
    waves: [svg(120, 40, `<path d='M0 20Q30 0 60 20T120 20' fill='none' stroke='${dark ? '#fff' : '#000'}' stroke-opacity='0.14' stroke-width='2'/>`), `${u(120)} ${u(40)}`],
    grain: [svg(300, 300, `<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${dark ? 1 : 0} 0 0 0 0 ${dark ? 1 : 0} 0 0 0 0 ${dark ? 1 : 0} 0.9 0 0 0 -0.28'/></filter><rect width='300' height='300' filter='url(#n)' opacity='0.55'/>`), `${u(300)} ${u(300)}`],
  }[b.pattern] as [string, string]
  return { backgroundColor: b.color, backgroundImage: image, backgroundSize: size }
}

export const defaultFrame = (type: Frame['type']): Frame => {
  if (type === 'none') return { type, radius: 14 }
  if (type === 'browser') return { type, theme: 'light', showUrl: true, radius: 12 }
  return { type, device: 'macbook-pro-14', style: 'realistic' }
}

/** Con los Marcos realistas desactivados, lo guardado con ellos pasa a genérico (ADR 0004). */
export function allowFrames<T extends { scenes: { frame: Frame }[] }>(saved: T, realistic: boolean): T {
  if (realistic) return saved
  return { ...saved, scenes: saved.scenes.map(s => (s.frame.type === 'device' ? { ...s, frame: { ...s.frame, style: 'generic' as const } } : s)) }
}

/** Cómo se identifica una Composición: su sitio, o el de su primera Escena con uno. */
export function compositionName({ url, scenes }: CompositionDocument) {
  const shown = scenes.some(s => s.source === 'main') ? url : scenes.find(s => s.source === 'own')?.ownUrl
  return shown ? displayUrl(shown) : 'Imagen propia'
}
