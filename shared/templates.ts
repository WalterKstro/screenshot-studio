import * as z from 'zod'
import { compositionSchema, sceneSchema, type Capture, type CompositionDocument } from './composition'
import { viewportOf, type DeviceId, type Frame, type ViewportId } from './frames'
import { displayUrl } from './url'

/** Una Composición sin contenido: ni sitio, ni Capturas, ni Imágenes propias. */
export const templateSchema = compositionSchema.extend({
  scenes: z.array(sceneSchema.omit({ capture: true, address: true })).min(1).max(3),
})
export const templateName = z.string().trim().min(1).max(60)

export type Template = z.infer<typeof templateSchema>
export type StoredTemplate = { id: string, name: string, template: Template }
export type ListedTemplate = StoredTemplate & {
  /** Viene con la app: se puede cambiar y restaurar, no borrar */
  included: boolean
  changed: boolean
}

const flat = { x: 0, y: 0, z: 0 }
const size = { width: 1600, height: 900 }
const device = (id: DeviceId): Frame => ({ type: 'device', device: id, style: 'realistic' })

// Las inclinadas no están en la mitad exacta: así queda centrado lo que se ve
export const includedTemplates: StoredTemplate[] = [
  { id: 'laptop', name: 'Laptop', template: {
    size,
    background: { type: 'gradient', shape: 'linear', from: '#f7b267', to: '#c8456b', angle: 135 },
    scenes: [{ frame: device('macbook-pro-14'), x: 800, y: 450, scale: 1.05, rotate: flat, shadow: 50 }],
  } },
  { id: 'laptop-phone', name: 'Laptop y teléfono', template: {
    size,
    background: { type: 'solid', color: '#e4e6e8' },
    scenes: [
      { frame: device('macbook-pro-14'), x: 735, y: 435, scale: 1, rotate: flat, shadow: 50 },
      { frame: device('iphone-18-pro'), x: 1285, y: 545, scale: 0.8, rotate: flat, shadow: 50 },
    ],
  } },
  { id: 'all-screens', name: 'Todas las pantallas', template: {
    size,
    background: { type: 'gradient', shape: 'linear', from: '#d9c8f0', to: '#7c6bb8', angle: 160 },
    scenes: [
      { frame: device('macbook-pro-14'), x: 800, y: 400, scale: 0.95, rotate: flat, shadow: 50 },
      { frame: device('ipad-pro-11'), x: 355, y: 610, scale: 0.55, rotate: flat, shadow: 50 },
      { frame: device('iphone-18-pro'), x: 1320, y: 590, scale: 0.62, rotate: flat, shadow: 50 },
    ],
  } },
  { id: 'laptop-angle', name: 'Laptop en ángulo', template: {
    size,
    background: { type: 'gradient', shape: 'linear', from: '#4b5a78', to: '#151a26', angle: 135 },
    scenes: [{ frame: device('macbook-pro-14'), x: 750, y: 444, scale: 1.1, rotate: { x: 8, y: -20, z: 2 }, shadow: 60 }],
  } },
  { id: 'phone-angle', name: 'Teléfono en ángulo', template: {
    size,
    background: { type: 'gradient', shape: 'linear', from: '#4f46e5', to: '#db2777', angle: 135 },
    scenes: [{ frame: device('iphone-18-pro'), x: 798, y: 429, scale: 1.1, rotate: { x: 14, y: -22, z: 10 }, shadow: 60 }],
  } },
  { id: 'browser', name: 'Navegador', template: {
    size,
    background: { type: 'texture', pattern: 'dots', color: '#d8cbb8' },
    scenes: [{ frame: { type: 'browser', theme: 'light', showUrl: true, radius: 12 }, x: 800, y: 450, scale: 1.1, rotate: flat, shadow: 50 }],
  } },
]

export const isIncluded = (id: string) => includedTemplates.some(t => t.id === id)

/** Las incluidas, con sus cambios si los hay, y después las del usuario. */
export function allTemplates(stored: StoredTemplate[]): ListedTemplate[] {
  return [
    ...includedTemplates.map((t) => {
      const own = stored.find(s => s.id === t.id)
      return { ...t, template: own?.template ?? t.template, included: true, changed: !!own }
    }),
    ...stored.filter(s => !isIncluded(s.id)).map(s => ({ ...s, included: false, changed: false })),
  ]
}

export function toTemplate({ size, background, scenes }: CompositionDocument): Template {
  return { size, background, scenes: scenes.map(({ frame, x, y, scale, rotate, shadow }) => ({ frame, x, y, scale, rotate, shadow })) }
}

/** Una Composición nueva: esta Plantilla con las Capturas de un sitio. */
export function fromTemplate({ size, background, scenes }: Template, url: string, captures: Partial<Record<ViewportId, Capture>>): CompositionDocument {
  return {
    url,
    size,
    background,
    backgroundImage: background.type === 'image' ? background.id : null,
    format: 'png',
    scale: 2,
    scenes: scenes.map(s => ({
      ...s, address: displayUrl(url), source: 'main', ownUrl: '', upload: null, scroll: 0, wait: 0, hidden: [], capture: captures[viewportOf(s.frame)] ?? null,
    })),
  }
}

/** Lo que muestra una Escena y en qué pantalla, sin cómo está colocada. */
export type Content = Pick<CompositionDocument['scenes'][number], 'source' | 'ownUrl' | 'upload' | 'scroll' | 'wait' | 'hidden' | 'capture'> & { screen: ViewportId }

/**
 * Reparte lo que ya muestra una Composición entre las pantallas de otra Plantilla.
 * Primero por tipo de pantalla, contando lo que se quedó antes sin Escena; después, lo actual en orden.
 * Lo que quede con `capture` null hay que capturarlo.
 */
export function placeContents(screens: ViewportId[], url: string, current: Content[], spare: Content[]) {
  const left = [...current, ...spare]
  const take = (found: Content | undefined) => (found ? left.splice(left.indexOf(found), 1)[0]! : null)

  const placed = screens.map(screen => take(left.find(c => c.screen === screen)))
  const upload = url ? null : [...current, ...spare].find(c => c.upload)?.upload ?? null
  const contents = screens.map((screen, i): Content => {
    const same = placed[i]
    if (same) return same
    const moved = take(left.find(c => current.includes(c)))
    if (moved) return { ...moved, screen, capture: moved.source === 'upload' ? moved.upload : null }
    return { screen, source: upload ? 'upload' : 'main', ownUrl: '', upload, scroll: 0, wait: 0, hidden: [], capture: upload }
  })
  // Si el sitio se captura otra vez mientras tanto, la Captura de antes ya no serviría
  return { contents, spare: left.map(c => ({ ...c, capture: c.source === 'upload' ? c.upload : null })) }
}
