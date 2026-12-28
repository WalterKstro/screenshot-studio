// Geometría de los Marcos. Todo en píxeles del archivo realista, menos `strip`, que va en píxeles CSS.

/** Cómo se toma una Captura: el tipo de pantalla decide ancho, densidad y si el sitio se ve como móvil. */
export const viewports = {
  'desktop': { width: 1440, height: 900, density: 2, mobile: false },
  'macbook-pro-14': { width: 1512, height: 945, density: 2, mobile: false },
  'imac-24': { width: 2240, height: 1260, density: 2, mobile: false },
  'ipad-pro-11': { width: 1210, height: 810, density: 2, mobile: true },
  'iphone-18-pro': { width: 402, height: 812, density: 3, mobile: true },
} as const

export type ViewportId = keyof typeof viewports
export const viewportIds = Object.keys(viewports) as [ViewportId, ...ViewportId[]]

type Box = { x: number, y: number, width: number, height: number }
/** Rectángulo redondeado */
type Part = Box & { radius: number }

// `body` es el contorno del Dispositivo: sin él, uno que no es rectangular no se podría centrar al inclinarlo
export const devices = {
  'macbook-pro-14': {
    name: 'MacBook Pro 14"', short: 'MacBook',
    file: { width: 3824, height: 2564 },
    visible: { x: 9, y: 245, width: 3806, height: 2296 },
    screen: { x: 400, y: 300, width: 3024, height: 1964 },
    radius: [24, 24, 0, 0], strip: 37, status: false,
    body: [{ x: 345, y: 245, width: 3134, height: 2200, radius: 84 }, { x: 9, y: 2385, width: 3806, height: 156, radius: 70 }],
  },
  'imac-24': {
    name: 'iMac 24"', short: 'iMac',
    file: { width: 4880, height: 5720 },
    visible: { x: 82, y: 1481, width: 4716, height: 3977 },
    screen: { x: 200, y: 1600, width: 4480, height: 2520 },
    radius: [0, 0, 0, 0], strip: 0, status: false,
    body: [{ x: 82, y: 1481, width: 4716, height: 3232, radius: 90 }, { x: 1882, y: 4700, width: 1119, height: 758, radius: 0 }],
  },
  'ipad-pro-11': {
    name: 'iPad Pro 11"', short: 'iPad',
    file: { width: 2620, height: 1868 },
    visible: { x: 5, y: 5, width: 2606, height: 1855 },
    screen: { x: 100, y: 100, width: 2420, height: 1668 },
    radius: [40, 40, 40, 40], strip: 24, status: true,
    body: [{ x: 5, y: 5, width: 2606, height: 1855, radius: 170 }],
  },
  'iphone-18-pro': {
    name: 'iPhone 18 Pro', short: 'iPhone',
    file: { width: 1406, height: 2822 },
    visible: { x: 44, y: 53, width: 1319, height: 2716 },
    screen: { x: 100, y: 100, width: 1206, height: 2622 },
    radius: [150, 150, 150, 150], strip: 62, status: true,
    body: [{ x: 44, y: 53, width: 1319, height: 2716, radius: 226 }],
  },
} as const satisfies Partial<Record<ViewportId, {
  name: string, short: string, file: { width: number, height: number }, visible: Box, screen: Box,
  radius: readonly number[], strip: number, status: boolean, body: readonly Part[]
}>>

export type DeviceId = keyof typeof devices
export const deviceIds = Object.keys(devices) as [DeviceId, ...DeviceId[]]

export type Frame =
  | { type: 'none', radius: number }
  | { type: 'browser', theme: 'light' | 'dark', showUrl: boolean, radius: number }
  | { type: 'device', device: DeviceId, style: 'realistic' | 'generic' }

/** Alto de la barra del navegador, en píxeles CSS. */
export const BROWSER_BAR = 44

export const viewportOf = (frame: Frame): ViewportId => (frame.type === 'device' ? frame.device : 'desktop')

/** Tamaño exterior, contorno y hueco de la pantalla, medidos desde la esquina del Marco. */
export function frameGeometry(frame: Frame) {
  if (frame.type === 'device') {
    const { visible, screen, radius, strip, body } = devices[frame.device]
    return {
      width: visible.width,
      height: visible.height,
      screen: { x: screen.x - visible.x, y: screen.y - visible.y, width: screen.width, height: screen.height },
      radius: radius as readonly number[],
      strip: strip * viewports[frame.device].density,
      body: body.map((p): Part => ({ ...p, x: p.x - visible.x, y: p.y - visible.y })),
    }
  }
  const { width, height } = viewports.desktop
  const bar = frame.type === 'browser' ? BROWSER_BAR : 0
  const r = frame.radius
  return {
    width,
    height: height + bar,
    screen: { x: 0, y: bar, width, height },
    radius: bar ? [0, 0, r, r] : [r, r, r, r],
    strip: 0,
    body: [{ x: 0, y: 0, width, height: height + bar, radius: r }],
  }
}

/** Cómo se nombra una Escena por su Marco. */
export const frameName = (frame: Frame) => (frame.type === 'device' ? devices[frame.device].short : frame.type === 'browser' ? 'Navegador' : 'Sin marco')
