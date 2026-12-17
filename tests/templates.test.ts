import { describe, expect, it } from 'vitest'
import { sceneWidth } from '../shared/composition'
import { frameGeometry } from '../shared/frames'
import { includedTemplates, templateName, templateSchema, toTemplate } from '../shared/templates'
import { documentExample, IMAGES } from './example'

describe.each(includedTemplates)('plantilla $name', ({ template }) => {
  it('es válida', () => expect(templateSchema.parse(template)).toEqual(template))
  it('ninguna Escena se sale de la imagen', () => {
    for (const s of template.scenes) {
      const width = sceneWidth(s, template.size)
      const g = frameGeometry(s.frame)
      const height = width * g.height / g.width
      expect(s.x - width / 2).toBeGreaterThan(0)
      expect(s.x + width / 2).toBeLessThan(template.size.width)
      expect(s.y - height / 2).toBeGreaterThan(0)
      expect(s.y + height / 2).toBeLessThan(template.size.height)
    }
  })
})

it('una Plantilla no guarda el sitio, las Capturas ni las Imágenes propias', () => {
  const template = toTemplate(documentExample())
  expect(templateSchema.parse(template)).toEqual(template)
  const text = JSON.stringify(template)
  for (const secret of ['ejemplo.com', ...Object.values(IMAGES)]) expect(text).not.toContain(secret)
})

it('el nombre no puede quedar vacío', () => {
  expect(templateName.safeParse('   ').success).toBe(false)
  expect(templateName.parse('  Mi portada ')).toBe('Mi portada')
})
