import * as z from 'zod'
import { compositionSchema, sceneSchema, type CompositionDocument } from './composition'
import type { DeviceId, Frame } from './frames'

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

export const includedTemplates: StoredTemplate[] = [
  { id: 'laptop', name: 'Laptop', template: {
    size,
    background: { type: 'gradient', from: '#f7b267', to: '#c8456b', angle: 135 },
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
    background: { type: 'gradient', from: '#d9c8f0', to: '#7c6bb8', angle: 160 },
    scenes: [
      { frame: device('macbook-pro-14'), x: 800, y: 400, scale: 0.95, rotate: flat, shadow: 50 },
      { frame: device('ipad-pro-11'), x: 355, y: 610, scale: 0.55, rotate: flat, shadow: 50 },
      { frame: device('iphone-18-pro'), x: 1320, y: 590, scale: 0.62, rotate: flat, shadow: 50 },
    ],
  } },
  { id: 'laptop-angle', name: 'Laptop en ángulo', template: {
    size,
    background: { type: 'gradient', from: '#4b5a78', to: '#151a26', angle: 135 },
    scenes: [{ frame: device('macbook-pro-14'), x: 800, y: 450, scale: 1.1, rotate: { x: 8, y: -20, z: 2 }, shadow: 60 }],
  } },
  { id: 'phone-angle', name: 'Teléfono en ángulo', template: {
    size,
    background: { type: 'gradient', from: '#4f46e5', to: '#db2777', angle: 135 },
    scenes: [{ frame: device('iphone-18-pro'), x: 800, y: 450, scale: 1.1, rotate: { x: 14, y: -22, z: 10 }, shadow: 60 }],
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
