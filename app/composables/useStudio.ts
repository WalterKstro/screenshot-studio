import { defaultFrame, gradients, sceneWidth, sizes, type Background, type Capture, type Composition, type CompositionDocument, type DraftScene, type Format } from '~~/shared/composition'
import { viewportOf, type DeviceId, type Frame } from '~~/shared/frames'
import { normalizeUrl } from '~~/shared/url'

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

const MAX_SCENES = 3
let nextId = 1
// Capturas ya hechas o en camino: cambiar de Marco y volver no repite el trabajo.
// Caducan antes de que el servidor borre las que nadie usa (server/utils/cleanup.ts)
const CACHE_FOR = 12 * 3_600_000
const cache = new Map<string, Promise<Capture>>()
const failed = new Set<string>()

// Dónde aparece cada Escena nueva, en proporción de la Composición
const SPOTS = [{ x: 0.5, y: 0.5, scale: 1 }, { x: 0.82, y: 0.62, scale: 0.72 }, { x: 0.17, y: 0.66, scale: 0.6 }]
// Las Escenas que acompañan a la primera usan pantallas pequeñas, que la tapan menos
const COMPANIONS: DeviceId[] = ['iphone-18-pro', 'ipad-pro-11', 'macbook-pro-14']

const defaultSize = (): Composition['size'] => ({ width: sizes[0]!.width, height: sizes[0]!.height })
const defaultBackground = (): Background => ({ type: 'gradient', from: gradients[0]![0], to: gradients[0]![1], angle: 135 })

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

  const scene = computed(() => scenes.value[selected.value])
  const composition = computed(() => ({ size: size.value, background: background.value, scenes: scenes.value }))
  const ready = computed(() => scenes.value.length > 0 && scenes.value.every(s => s.status === 'ready'))
  const palette = computed(() => [...new Set(scenes.value.flatMap(s => s.capture?.palette ?? []))].slice(0, 8))
  /** El error que corresponde a la dirección principal */
  const mainError = computed(() => scenes.value.find(s => s.source === 'main' && s.error)?.error ?? '')

  function explain(e: unknown) {
    const { statusCode, data } = e as { statusCode?: number, data?: { message?: string } }
    if (statusCode === 401) navigateTo('/login')
    return data?.message || 'No hay conexión con el servidor. Inténtalo de nuevo.'
  }

  /** Lo que hay que pedir para una Escena; null si usa una imagen propia. */
  const wanted = (s: StudioScene) => (s.source === 'upload'
    ? null
    : { url: s.source === 'own' ? s.ownUrl : url.value, viewport: viewportOf(s.frame), scroll: s.scroll, wait: s.wait })

  async function load(s: StudioScene, { fresh = false } = {}) {
    s.error = ''
    const body = wanted(s)
    if (!body) {
      s.capture = s.upload
      s.status = 'ready'
      s.address = ''
      return
    }
    const key = JSON.stringify(body)
    s.address = body.url.replace(/^https?:\/\/(www\.)?|\/$/g, '')
    s.status = 'capturing'
    s.capture = null
    if (fresh || failed.delete(key)) cache.delete(key)
    let pending = cache.get(key)
    if (!pending) {
      pending = $fetch<Capture>('/api/captures', { method: 'POST', body })
      cache.set(key, pending)
      const request = pending
      setTimeout(() => { if (cache.get(key) === request) cache.delete(key) }, CACHE_FOR)
    }
    // Si mientras tanto se pidió otra cosa, este resultado ya no sirve
    const current = () => JSON.stringify(wanted(s)) === key && cache.get(key) === pending
    try {
      const capture = await pending
      if (!current()) return
      s.capture = capture
      s.status = 'ready'
    }
    catch (e) {
      if (!current()) return
      failed.add(key)
      s.error = explain(e)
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
    // Las que se guardaron a medio capturar
    for (const s of scenes.value) if (!s.capture) load(s)
  }

  function addScene(upload?: Capture) {
    const index = scenes.value.length
    if (index >= MAX_SCENES) return
    const spot = SPOTS[index]!
    const used = scenes.value.map(s => viewportOf(s.frame))
    const device = index ? COMPANIONS.find(d => !used.includes(d))! : 'macbook-pro-14'
    const frame: Frame = { type: 'device', device, style: realisticFrames ? 'realistic' : 'generic' }
    // Sin dirección principal solo se puede repetir la imagen propia
    const image = upload ?? (url.value ? null : scene.value?.upload ?? null)
    const half = sceneWidth({ frame, scale: spot.scale }, size.value) / 2 + size.value.width * 0.03
    const x = Math.min(size.value.width - half, Math.max(half, size.value.width * spot.x))
    scenes.value.push({
      id: nextId++,
      capture: null,
      address: '',
      frame,
      x: Math.round(x),
      y: Math.round(size.value.height * spot.y),
      scale: spot.scale,
      rotate: { x: 0, y: 0, z: 0 },
      shadow: 50,
      source: image ? 'upload' : 'main',
      ownUrl: '',
      upload: image,
      scroll: 0,
      wait: 0,
      status: 'capturing',
      error: '',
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

  /** Empieza otra Composición con esta dirección. Devuelve false si no es válida; en ese caso no cambia nada. */
  function startNew(input: string) {
    if (!normalizeUrl(input)) return false
    reset()
    return start(input)
  }

  function startWithImage(image: Capture) {
    reset()
    addScene(image)
  }

  /** Captura la dirección principal. Devuelve false si no es válida; en ese caso no empieza nada. */
  function start(input: string) {
    const normalized = normalizeUrl(input)
    if (!normalized) return false
    url.value = normalized
    exportError.value = ''
    if (!scenes.value.length) addScene()
    // Si ninguna Escena muestra el sitio principal, pasa a mostrarlo la seleccionada
    else if (!scenes.value.some(s => s.source === 'main')) useMainUrl(scene.value!)
    else for (const s of scenes.value) if (s.source === 'main') load(s, { fresh: true })
    return true
  }

  function setOwnUrl(s: StudioScene, input: string) {
    const normalized = normalizeUrl(input)
    if (!normalized) return false
    s.ownUrl = normalized
    s.source = 'own'
    load(s, { fresh: true })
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
    catch (e) { throw new Error(explain(e)) }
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
        ? explain(e)
        : 'No se pudo generar la imagen. Inténtalo de nuevo.'
    }
    finally { exporting.value = false }
  }

  return {
    id, saving, realisticFrames, url, size, background, keptBackgrounds, scenes, selected, scene, composition, ready, palette, mainError, format, scale, exporting, exportError, MAX_SCENES,
    reset, toDocument, restore, start, startNew, startWithImage, load, addScene, removeScene, bringToFront, setOwnUrl, useMainUrl, setFrame, setSize, setBackground, upload, download,
  }
}
