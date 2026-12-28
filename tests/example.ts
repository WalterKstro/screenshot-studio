import type { CompositionDocument } from '../shared/composition'

export const IMAGES = {
  capture: '11111111-1111-4111-8111-111111111111',
  upload: '22222222-2222-4222-8222-222222222222',
  background: '33333333-3333-4333-8333-333333333333',
}

/** Un documento válido que usa las tres clases de imagen. */
export function documentExample(): CompositionDocument {
  return {
    url: 'https://ejemplo.com/',
    size: { width: 1600, height: 900 },
    background: { type: 'solid', color: '#e4e6e8' },
    backgroundImage: IMAGES.background,
    format: 'png',
    scale: 2,
    scenes: [{
      capture: { id: IMAGES.capture, topColor: '#ffffff', palette: ['#2050e0'] },
      address: 'ejemplo.com',
      frame: { type: 'device', device: 'macbook-pro-14', style: 'realistic' },
      x: 800,
      y: 450,
      scale: 1,
      rotate: { x: 0, y: 0, z: 0 },
      shadow: 50,
      source: 'main',
      ownUrl: '',
      upload: { id: IMAGES.upload, topColor: '#000000', palette: [] },
      scroll: 0,
      wait: 0,
      hidden: [],
    }],
  }
}
