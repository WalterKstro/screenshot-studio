import { defaultFrame, gradients, sceneWidth, sizes, type Background, type Capture, type Composition, type CompositionDocument, type DraftScene, type Format } from '~~/shared/composition'
import { viewportOf, type DeviceId, type Frame } from '~~/shared/frames'
import { placeContents, type Content, type Template } from '~~/shared/templates'
import { displayUrl, normalizeUrl } from '~~/shared/url'

export type StudioScene = Omit<DraftScene, 'capture'> & {
  id: number
  capture: Capture | null
  /** De dónde sale la imagen: la dirección principal, una propia o un archivo */
  source: 'main' | 'own' | 'upload'
  ownUrl: string
  upload: Capture | null
  scroll: number
  wait: number
  status: 'capturing' | 'ready' | 'error'
  error: string
}

/** La Composición como estaba antes de cambiar de Plantilla */
type Before = {
  url: string
  size: Composition['size']
  background: Background
  keptBackgrounds: Partial<Record<Background['type'], Background>>
  scenes: StudioScene[]
  selected: number
  spare: Content[]
  /** El Fondo transparente de la Plantilla obligó a dejar el JPG */
  wasJpeg: boolean
}

const MAX_SCENES = 3
let nextId = 1
// Lo último que pidió cada Escena: lo que llegue de antes ya no sirve
const latest = new Map<number, Promise<Capture>>()

// Dónde aparecen la segunda y la tercera Escena, en proporción de la Composición
const SPOTS = [{ x: 0.82, y: 0.62, scale: 0.72 }, { x: 0.17, y: 0.66, scale: 0.6 }]
// Las Escenas que acompañan a la primera usan pantallas pequeñas, que la tapan menos
const COMPANIONS: DeviceId[] = ['iphone-18-pro', 'ipad-pro-11', 'macbook-pro-14']

const defaultSize = (): Composition['size'] => ({ width: sizes[0]!.width, height: sizes[0]!.height })
const defaultBackground = (): Background => ({ type: 'gradient', from: gradients[0]![0], to: gradients[0]![1], angle: 135 })

const copyBackgrounds = (kept: Before['keptBackgrounds']): Before['keptBackgrounds'] =>
  Object.fromEntries(Object.entries(kept).map(([type, b]) => [type, { ...b }]))

/** Estado de la Composición en curso. Lo guarda useSaving. */
export function useStudio() {
  const { realisticFrames } = useRuntimeConfig().public
  /** Identificador de la Composición guardada; null si todavía no se ha guardado */
  const id = useState<string | null>('id', () => null)
  const saving = useState<{ status: 'idle' | 'saving' | 'saved' | 'error' | 'deleted', message: string }>('saving', () => ({ status: 'idle', message: '' }))
  const url = useState('url', () => '')
  const size = useState<Composition['size']>('size', defaultSize)
  const background = useState<Background>('background', defaultBackground)
  /** Último Fondo de cada tipo: al cambiar de tipo y volver, se recupera */
  const keptBackgrounds = useState<Partial<Record<Background['type'], Background>>>('kept', () => ({}))
  const scenes = useState<StudioScene[]>('scenes', () => [])
  const selected = useState('selected', () => 0)
  const format = useState<Format>('format', () => 'png')
  const scale = useState<1 | 2>('scale', () => 2)
  const exporting = useState('exporting', () => false)
  const exportError = useState('exportError', () => '')

  /** Lo que mostraban las Escenas que desaparecieron al cambiar de Plantilla */
  const spare = useState<Content[]>('spare', () => [])
  const befores = useState<Before[]>('befores', () => [])
  /** Cambia con cada Plantilla aplicada o deshecha: los paneles con estado propio empiezan de cero */
  const arrangement = useState('arrangement', () => 0)

  const scene = computed(() => scenes.value[selected.value])
  const composition = computed(() => ({ size: size.value, background: background.value, scenes: scenes.value }))
  const ready = computed(() => scenes.value.length > 0 && scenes.value.every(s => s.status === 'ready'))
  const palette = computed(() => [...new Set(scenes.value.flatMap(s => s.capture?.palette ?? []))].slice(0, 8))
  /** El error que corresponde a la dirección principal */
  const mainError = computed(() => scenes.value.find(s => s.source === 'main' && s.error)?.error ?? '')

  /** Lo que hay que pedir para una Escena; null si usa una imagen propia. */
  const wanted = (s: Omit<StudioScene, 'id' | 'status' | 'error'>): CaptureRequest | null => (s.source === 'upload'
    ? null
    : { url: s.source === 'own' ? s.ownUrl : url.value, viewport: viewportOf(s.frame), scroll: s.scroll, wait: s.wait })

  async function load(s: StudioScene) {
    s.error = ''
    const body = wanted(s)
    if (!body) {
      latest.delete(s.id)
      s.capture = s.upload
      s.status = 'ready'
      s.address = ''
      return
    }
    s.address = displayUrl(body.url)
    s.status = 'capturing'
    s.capture = null
    const request = requestCapture(body)
    latest.set(s.id, request)
    try {
      const capture = await request
      if (latest.get(s.id) !== request) return
      s.capture = capture
      s.status = 'ready'
    }
    catch (e) {
      if (latest.get(s.id) !== request) return
      s.error = explainError(e)
      s.status = 'error'
    }
  }

  /** Deja todo como al empezar. */
  function reset() {
    id.value = null
    saving.value = { status: 'idle', message: '' }
    url.value = ''
    size.value = defaultSize()
    background.value = defaultBackground()
    keptBackgrounds.value = {}
    scenes.value = []
    selected.value = 0
    format.value = 'png'
    scale.value = 2
    exportError.value = ''
    spare.value = []
    befores.value = []
  }

  function toDocument(): CompositionDocument {
    const image = background.value.type === 'image' ? background.value : keptBackgrounds.value.image
    return {
      url: url.value,
      size: size.value,
      background: background.value,
      backgroundImage: image?.type === 'image' ? image.id : null,
      format: format.value,
      scale: scale.value,
      scenes: scenes.value.map(({ id: _id, status: _status, error: _error, ...rest }) => rest),
    }
  }

  function restore(savedId: string, document: CompositionDocument) {
    reset()
    id.value = savedId
    url.value = document.url
    size.value = document.size
    background.value = document.background
    if (document.backgroundImage) keptBackgrounds.value = { image: { type: 'image', id: document.backgroundImage } }
    format.value = document.format
    scale.value = document.scale
    scenes.value = document.scenes.map(s => ({ ...s, id: nextId++, status: s.capture ? 'ready' : 'capturing', error: '' }))
    for (const s of scenes.value) {
      const body = wanted(s)
      // Las que se guardaron a medio capturar
      if (!s.capture) load(s)
      else if (body) rememberCapture(body, s.capture)
    }
  }

  /** Empieza una Composición nueva con una Plantilla y un sitio, o una Imagen propia. */
  function startFrom(template: Template, site: string, image: Capture | null) {
    reset()
    url.value = site
    size.value = { ...template.size }
    background.value = { ...template.background }
    scenes.value = template.scenes.map(s => ({ ...structuredClone(toRaw(s)), ...newContent(image) }))
    for (const s of scenes.value) load(s)
  }

  /** Las Escenas que tendría esta Composición con otra Plantilla, y lo que se quedaría sin sitio. */
  function arrange(template: Template) {
    const current = scenes.value.map(({ source, ownUrl, upload, scroll, wait, capture, frame }): Content =>
      ({ source, ownUrl, upload, scroll, wait, capture, screen: viewportOf(frame) }))
    const placed = placeContents(template.scenes.map(s => viewportOf(s.frame)), url.value, current, spare.value)
    return {
      spare: placed.spare,
      scenes: template.scenes.map((s, i) => {
        const { screen: _screen, ...content } = placed.contents[i]!
        const next = { ...structuredClone(toRaw(s)), ...content, address: '' }
        next.address = displayUrl(wanted(next)?.url ?? '')
        return next
      }),
    }
  }

  /** Cambia la Plantilla de la Composición en curso, sin perder su sitio ni sus imágenes. */
  function applyTemplate(template: Template) {
    const next = arrange(template)
    const now = background.value
    befores.value.push({
      url: url.value,
      size: size.value,
      // Copias: el panel de Fondo modifica los colores en el mismo objeto
      background: { ...now },
      keptBackgrounds: copyBackgrounds(keptBackgrounds.value),
      scenes: scenes.value,
      selected: selected.value,
      spare: spare.value,
      wasJpeg: format.value === 'jpeg' && template.background.type === 'transparent',
    })
    keptBackgrounds.value[now.type] = { ...now }
    setBackground({ ...template.background })
    size.value = { ...template.size }
    spare.value = next.spare
    selected.value = 0
    scenes.value = next.scenes.map(s => ({ ...s, id: nextId++, status: s.capture ? 'ready' : 'capturing', error: '' }))
    for (const s of scenes.value) if (!s.capture) load(s)
    arrangement.value++
  }

  /** Vuelve a como estaba todo antes del último cambio de Plantilla. */
  function undoTemplate() {
    const before = befores.value.pop()
    if (!before) return
    url.value = before.url
    size.value = before.size
    keptBackgrounds.value = before.keptBackgrounds
    setBackground(before.background)
    if (before.wasJpeg) format.value = 'jpeg'
    spare.value = before.spare
    scenes.value = before.scenes
    selected.value = before.selected
    arrangement.value++
  }

  const newContent = (image: Capture | null) => ({
    id: nextId++,
    capture: null,
    address: '',
    source: image ? 'upload' as const : 'main' as const,
    ownUrl: '',
    upload: image,
    scroll: 0,
    wait: 0,
    status: 'capturing' as const,
    error: '',
  })

  function addScene() {
    const index = scenes.value.length
    if (index >= MAX_SCENES) return
    const spot = SPOTS[index - 1]!
    const used = scenes.value.map(s => viewportOf(s.frame))
    const frame: Frame = { type: 'device', device: COMPANIONS.find(d => !used.includes(d))!, style: realisticFrames ? 'realistic' : 'generic' }
    const half = sceneWidth({ frame, scale: spot.scale }, size.value) / 2 + size.value.width * 0.03
    const x = Math.min(size.value.width - half, Math.max(half, size.value.width * spot.x))
    scenes.value.push({
      frame,
      x: Math.round(x),
      y: Math.round(size.value.height * spot.y),
      scale: spot.scale,
      rotate: { x: 0, y: 0, z: 0 },
      shadow: 50,
      // Sin dirección principal solo se puede repetir la imagen propia
      ...newContent(url.value ? null : scene.value?.upload ?? null),
    })
    selected.value = index
    load(scenes.value[index]!)
  }

  function removeScene() {
    scenes.value.splice(selected.value, 1)
    selected.value = Math.max(0, selected.value - 1)
  }

  function bringToFront() {
    scenes.value.push(...scenes.value.splice(selected.value, 1))
    selected.value = scenes.value.length - 1
  }

  /** Captura otra vez la dirección principal, que puede haber cambiado. */
  function start(site: string) {
    url.value = site
    exportError.value = ''
    forgetCaptures(site)
    // Si ninguna Escena muestra el sitio principal, pasa a mostrarlo la seleccionada
    if (!scenes.value.some(s => s.source === 'main')) useMainUrl(scene.value!)
    else for (const s of scenes.value) if (s.source === 'main') load(s)
  }

  function setOwnUrl(s: StudioScene, input: string) {
    const normalized = normalizeUrl(input)
    if (!normalized) return false
    s.ownUrl = normalized
    s.source = 'own'
    forgetCaptures(normalized)
    load(s)
    return true
  }

  function useMainUrl(s: StudioScene) {
    s.source = 'main'
    load(s)
  }

  function setFrame(s: StudioScene, frame: Frame) {
    const before = viewportOf(s.frame)
    s.frame = frame
    if (viewportOf(frame) !== before || s.status === 'error') load(s)
  }

  function setSize(next: Composition['size']) {
    // Las Escenas conservan su lugar relativo
    for (const s of scenes.value) {
      s.x = Math.round(s.x * next.width / size.value.width)
      s.y = Math.round(s.y * next.height / size.value.height)
    }
    size.value = next
  }

  function setBackground(next: Background) {
    background.value = next
    if (next.type === 'transparent' && format.value === 'jpeg') format.value = 'png'
  }

  /** Sube un archivo. Si falla, lanza un Error con el mensaje para la persona. */
  async function upload(file: File) {
    try { return await $fetch<Capture>('/api/uploads', { method: 'POST', body: file, headers: { 'content-type': 'application/octet-stream' } }) }
    catch (e) { throw new Error(explainError(e)) }
  }

  async function download() {
    exporting.value = true
    exportError.value = ''
    try {
      const blob = await $fetch<Blob>('/api/export', {
        method: 'POST',
        body: { composition: composition.value, format: format.value, scale: scale.value },
        responseType: 'blob',
      })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      const name = url.value ? new URL(url.value).hostname.replace(/^www\./, '') : 'composicion'
      link.download = `${name}.${format.value === 'jpeg' ? 'jpg' : format.value}`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    }
    catch (e) {
      // Con responseType blob, el mensaje del servidor llega sin interpretar
      exportError.value = (e as { statusCode?: number }).statusCode === 401
        ? explainError(e)
        : 'No se pudo generar la imagen. Inténtalo de nuevo.'
    }
    finally { exporting.value = false }
  }

  return {
    id, saving, realisticFrames, url, size, background, keptBackgrounds, scenes, selected, scene, composition, ready, palette, mainError, format, scale, exporting, exportError, MAX_SCENES, befores, arrangement,
    reset, toDocument, restore, start, startFrom, wanted, arrange, applyTemplate, undoTemplate, load, addScene, removeScene, bringToFront, setOwnUrl, useMainUrl, setFrame, setSize, setBackground, upload, download,
  }
}
