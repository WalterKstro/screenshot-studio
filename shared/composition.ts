import * as z from 'zod'

// Medidas en píxeles del archivo del Marco. `css` y `density` definen cómo se toma la Captura.
export const devices = {
  'macbook-pro-14': {
    name: 'MacBook Pro 14"',
    frame: { width: 3824, height: 2564 },
    screen: { x: 400, y: 300, width: 3024, height: 1964, radius: [24, 24, 0, 0] },
    density: 2,
    // Franja superior en píxeles CSS: deja libre el notch
    strip: 37,
  },
} as const

export type DeviceId = keyof typeof devices
export const deviceIds = Object.keys(devices) as [DeviceId, ...DeviceId[]]

/** Tamaño de ventana con el que se captura un sitio para que encaje sin estirarse. */
export function captureViewport(id: DeviceId) {
  const { screen, density, strip } = devices[id]
  return { width: screen.width / density, height: screen.height / density - strip }
}

const hex = z.string().regex(/^#[0-9a-f]{6}$/)

export const captureSchema = z.object({ id: z.uuid(), topColor: hex })

export const backgroundSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('solid'), color: hex }),
  z.object({ type: z.literal('gradient'), from: hex, to: hex, angle: z.number().min(0).max(360) }),
])

const coordinate = z.number().min(-10_000).max(10_000)
const degrees = z.number().min(-180).max(180)

const sceneSchema = z.object({
  capture: captureSchema,
  device: z.enum(deviceIds),
  x: coordinate,
  y: coordinate,
  width: z.number().min(50).max(4000),
  rotate: z.object({ x: degrees, y: degrees, z: degrees }),
})

// Coordenadas en una base de 1600 x 900; la Exportación la multiplica
export const compositionSchema = z.object({
  size: z.object({ width: z.literal(1600), height: z.literal(900) }),
  background: backgroundSchema,
  scenes: z.array(sceneSchema).min(1).max(3),
})

export type Capture = z.infer<typeof captureSchema>
export type Background = z.infer<typeof backgroundSchema>
export type Composition = z.infer<typeof compositionSchema>
export type Scene = Composition['scenes'][number]
/** En el editor una Escena puede estar esperando su Captura. */
export type DraftComposition = Omit<Composition, 'scenes'> & {
  scenes: (Omit<Scene, 'capture'> & { capture: Capture | null })[]
}

export const backgrounds: { name: string, value: Background }[] = [
  { name: 'Ocaso', value: { type: 'gradient', from: '#f7b267', to: '#c8456b', angle: 135 } },
  { name: 'Laguna', value: { type: 'gradient', from: '#7fd1c7', to: '#1f5f8b', angle: 135 } },
  { name: 'Lavanda', value: { type: 'gradient', from: '#d9c8f0', to: '#7c6bb8', angle: 135 } },
  { name: 'Musgo', value: { type: 'gradient', from: '#c5d86d', to: '#2f6b4f', angle: 135 } },
  { name: 'Niebla', value: { type: 'solid', color: '#e4e6e8' } },
  { name: 'Arena', value: { type: 'solid', color: '#d8cbb8' } },
  { name: 'Pizarra', value: { type: 'solid', color: '#3c4650' } },
  { name: 'Tinta', value: { type: 'solid', color: '#17191c' } },
]

export function backgroundCss(b: Background) {
  return b.type === 'solid' ? b.color : `linear-gradient(${b.angle}deg, ${b.from}, ${b.to})`
}

export function createComposition(background: Background, capture: Capture | null): DraftComposition {
  const size = { width: 1600, height: 900 } as const
  const width = 1150
  const { frame } = devices['macbook-pro-14']
  const height = width * frame.height / frame.width
  return {
    size,
    background,
    scenes: [{
      capture,
      device: 'macbook-pro-14',
      x: (size.width - width) / 2,
      y: Math.round((size.height - height) / 2),
      width,
      rotate: { x: 0, y: 0, z: 0 },
    }],
  }
}
