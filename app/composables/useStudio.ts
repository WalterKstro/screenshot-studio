import { resizeScenes } from '~~/shared/centering'
import { defaultFrame, gradients, keepBackground, newGradient, sceneWidth, sizes, type Background, type Capture, type Composition, type CompositionDocument, type DraftScene, type Format, type HiddenElement, type KeptBackgrounds } from '~~/shared/composition'
import { viewportOf, type DeviceId, type Frame } from '~~/shared/frames'
import { placeContents, type Content, type Template } from '~~/shared/templates'
import { displayUrl, normalizeUrl } from '~~/shared/url'

export type StudioScene = Omit<DraftScene, 'capture'> & {
  id: number
  capture: Capture | null
  /** La que se veía antes de volver a capturar. Solo se muestra en el editor */
  before: Capture | null
  /** De dónde sale la imagen: la dirección principal, una propia o un archivo */
  source: 'main' | 'own' | 'upload'
  ownUrl: string
  upload: Capture | null
  scroll: number
  wait: number
  /** Elementos ocultos */
  hidden: HiddenElement[]
  status: 'capturing' | 'ready' | 'error'
  error: string
}

/** La Composición en un momento del Historial */
export type StudioSnapshot = {
  url: string
  size: Composition['size']
  background: Background
  keptBackgrounds: KeptBackgrounds
  scenes: StudioScene[]
  selected: number
  spare: Content[]
  takes: number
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
const defaultBackground = (): Background => newGradient('linear', ...gradients[0]!)

/** Estado de la Composición en curso. Lo guarda useSaving. */
export function useStudio() {
  const { realisticFrames } = useRuntimeConfig().public
  /** Identificador de la Composición guardada; null si todavía no se ha guardado */
  const id = useState<string | null>('id', () => null)
  const saving = useState<{ status: 'idle' | 'saving' | 'saved' | 'error' | 'deleted', message: string }>('saving', () => ({ status: 'idle', message: '' }))
  const url = useState('url', () => '')
  const size = useState<Composition['size']>('size', defaultSize)
  const background = useState<Background>('background', defaultBackground)
  /** Al cambiar de tipo de Fondo, o de forma del Degradado, y volver, se recupera */
  const keptBackgrounds = useState<KeptBackgrounds>('kept', () => ({}))
  const scenes = useState<StudioScene[]>('scenes', () => [])
  const selected = useState('selected', () => 0)
  const format = useState<Format>('format', () => 'png')
  const scale = useState<1 | 2>('scale', () => 2)
  const exporting = useState<'' | 'download' | 'copy'>('exporting', () => '')
  const copied = useState('copied', () => false)
  const exportError = useState('exportError', () => '')

  /** Lo que mostraban las Escenas que desaparecieron al cambiar de Plantilla */
  const spare = useState<Content[]>('spare', () => [])
  /** Veces que se pidió capturar de nuevo: distingue una Captura repetida de la anterior */
  const takes = useState('takes', () => 0)
  /** Cambia al empezar o abrir una Composición: el Historial empieza de cero */
  const session = useState('session', () => 0)
  /** Cambia con cada Plantilla aplicada y al deshacer o rehacer: los paneles con estado propio empiezan de cero */
  const arrangement = useState('arrangement', () => 0)

  /** Se vuelve al editor con la Composición que sigue en memoria, más nueva que la guardada */
  const resuming = useState('resuming', () => false)

  const scene = computed(() => scenes.value[selected.value])
  const composition = computed(() => ({ size: size.value, background: background.value, scenes: scenes.value }))
  const ready = computed(() => scenes.value.length > 0 && scenes.value.every(s => s.status === 'ready'))
  const palette = computed(() => [...new Set(scenes.value.flatMap(s => (s.capture ?? s.before)?.palette ?? []))].slice(0, 8))
  /** El error que corresponde a la dirección principal */
  const mainError = computed(() => scenes.value.find(s => s.source === 'main' && s.error)?.error ?? '')

  /** Lo que hay que pedir para una Escena; null si usa una imagen propia. */
  const wanted = (s: Omit<StudioScene, 'id' | 'status' | 'error' | 'before'>): CaptureRequest | null => (s.source === 'upload'
    ? null
    : { url: s.source === 'own' ? s.ownUrl : url.value, viewport: viewportOf(s.frame), scroll: s.scroll, wait: s.wait, hidden: s.hidden.map(h => h.selector) })

  async function load(s: StudioScene) {
    s.error = ''
    const body = wanted(s)
    if (!body) {
      latest.delete(s.id)
      s.before = null
      s.capture = s.upload
      s.status = 'ready'
      s.address = ''
      return
    }
    s.address = displayUrl(body.url)
    s.status = 'capturing'
    s.before = s.capture ?? s.before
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
      // La anterior sigue sirviendo si es del mismo sitio y la misma pantalla
      s.capture = s.before && isSameView(s.before, body) ? s.before : null
      s.status = s.capture ? 'ready' : 'error'
    }
    s.before = null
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
    takes.value = 0
    session.value++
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
      scenes: scenes.value.map(({ id: _id, status: _status, error: _error, before: _before, ...rest }) => rest),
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
    scenes.value = document.scenes.map(s => ({ ...s, id: nextId++, status: s.capture ? 'ready' : 'capturing', error: '', before: null }))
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
    const current = scenes.value.map(({ source, ownUrl, upload, scroll, wait, hidden, capture, frame }): Content =>
      ({ source, ownUrl, upload, scroll, wait, hidden, capture, screen: viewportOf(frame) }))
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
    keepBackground(keptBackgrounds.value, now)
    setBackground({ ...template.background })
    size.value = { ...template.size }
    spare.value = next.spare
    selected.value = 0
    scenes.value = next.scenes.map(s => ({ ...s, id: nextId++, status: s.capture ? 'ready' : 'capturing', error: '', before: null }))
    for (const s of scenes.value) if (!s.capture) load(s)
    arrangement.value++
  }

  /** Una copia de todo lo que el Historial puede devolver. */
  const snapshot = (): StudioSnapshot => JSON.parse(JSON.stringify({
    url: url.value,
    size: size.value,
    background: background.value,
    keptBackgrounds: keptBackgrounds.value,
    scenes: scenes.value,
    selected: selected.value,
    spare: spare.value,
    takes: takes.value,
  }))

  /** Deja todo como en ese momento. Con `stale`, las Capturas son tan viejas que pueden ya no existir. */
  function putBack(saved: StudioSnapshot, stale: boolean) {
    const now = structuredClone(saved)
    const shown = new Set(scenes.value.map(s => s.capture?.id))
    latest.clear()
    url.value = now.url
    size.value = now.size
    keptBackgrounds.value = now.keptBackgrounds
    setBackground(now.background)
    spare.value = now.spare
    takes.value = now.takes
    scenes.value = now.scenes
    selected.value = Math.min(now.selected, now.scenes.length - 1)
    arrangement.value++
    for (const s of scenes.value) {
      const body = wanted(s)
      // Una que falló se queda como estaba: reintentar es decisión de la persona
      if (s.status === 'capturing' || (stale && body && !shown.has(s.capture?.id))) load(s)
      // Lo que se vuelva a pedir igual es esta Captura, no otra más nueva
      // Con un error a la vista, la que se muestra es la anterior a lo que se pidió
      else if (body && s.capture && !s.error) rememberCapture(body, s.capture)
    }
  }

  const newContent = (image: Capture | null) => ({
    id: nextId++,
    capture: null,
    before: null,
    address: '',
    source: image ? 'upload' as const : 'main' as const,
    ownUrl: '',
    upload: image,
    scroll: 0,
    wait: 0,
    hidden: [],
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
    // Lo oculto en un sitio no sirve en otro
    if (site !== url.value) for (const s of scenes.value) if (s.source === 'main') s.hidden = []
    url.value = site
    takes.value++
    exportError.value = ''
    forgetCaptures(site)
    // Si ninguna Escena muestra el sitio principal, pasa a mostrarlo la seleccionada
    if (!scenes.value.some(s => s.source === 'main')) setSource(scene.value!, 'main')
    else for (const s of scenes.value) if (s.source === 'main') load(s)
  }

  function setOwnUrl(s: StudioScene, input: string) {
    const normalized = normalizeUrl(input)
    if (!normalized) return false
    if (s.source !== 'own' || s.ownUrl !== normalized) s.hidden = []
    s.ownUrl = normalized
    s.source = 'own'
    takes.value++
    forgetCaptures(normalized)
    load(s)
    return true
  }

  function setSource(s: StudioScene, source: StudioScene['source']) {
    if (s.source !== source) s.hidden = []
    s.source = source
    load(s)
  }

  /** Oculta lo que hay en un punto de la Captura, en píxeles CSS. Si no se puede, lanza un Error con el mensaje para la persona. */
  async function hideAt(s: StudioScene, point: { x: number, y: number }) {
    const body = wanted(s)
    if (!body) return
    const { capture, element } = await requestHiding(body, point)
    setHidden(s.id, body, [...s.hidden, element], capture)
  }

  /** Vuelve a mostrar algunos Elementos ocultos: se quedan solo estos. Los errores, como en hideAt. */
  async function keepHidden(s: StudioScene, hidden: HiddenElement[]) {
    const body = wanted(s)
    if (!body) return
    try { setHidden(s.id, body, hidden, await requestCapture({ ...body, hidden: hidden.map(h => h.selector) })) }
    catch (e) { throw new Error(explainError(e)) }
  }

  /** Lo oculto y su Captura cambian a la vez: es un solo paso del Historial. */
  function setHidden(scene: number, asked: CaptureRequest, hidden: HiddenElement[], capture: Capture) {
    // Mientras tanto pudo cambiar el sitio, el Marco o la Escena entera
    const current = scenes.value.find(s => s.id === scene)
    const now = current && wanted(current)
    if (!now || captureKey(now) !== captureKey(asked)) return
    current.hidden = hidden
    rememberCapture(wanted(current)!, capture)
    current.capture = capture
    current.status = 'ready'
  }

  function setFrame(s: StudioScene, frame: Frame) {
    const before = viewportOf(s.frame)
    s.frame = frame
    if (viewportOf(frame) !== before || s.status === 'error') load(s)
  }

  function setSize(next: Composition['size']) {
    if (next.width === size.value.width && next.height === size.value.height) return
    resizeScenes(scenes.value, size.value, next).forEach((placed, i) => Object.assign(scenes.value[i]!, placed))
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

  const requestExport = (format: Format) => $fetch<Blob>('/api/export', {
    method: 'POST',
    body: { composition: composition.value, format, scale: scale.value },
    responseType: 'blob',
  })

  async function exportAs(way: 'download' | 'copy', task: () => Promise<void>) {
    if (exporting.value) return
    exporting.value = way
    exportError.value = ''
    copied.value = false
    try { await task() }
    catch (e) {
      const { name, statusCode } = e as { name?: string, statusCode?: number }
      if (name === 'NotAllowedError') exportError.value = 'El navegador no permitió copiar. Deja esta pestaña a la vista mientras se genera.'
      // Con responseType blob, el mensaje del servidor llega sin interpretar
      else exportError.value = statusCode === 401 ? explainError(e) : 'No se pudo generar la imagen. Inténtalo de nuevo.'
    }
    finally { exporting.value = '' }
  }

  const download = () => exportAs('download', async () => {
    const link = document.createElement('a')
    // Como son ahora: pueden cambiar mientras se genera
    const [type, times, { width, height }] = [format.value, scale.value, size.value]
    link.href = URL.createObjectURL(await requestExport(type))
    const name = url.value ? new URL(url.value).hostname.replace(/^www\./, '') : 'composicion'
    link.download = `${name}-${width * times}x${height * times}.${type === 'jpeg' ? 'jpg' : type}`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  })

  /** Al portapapeles, siempre en PNG: es lo que admiten los navegadores. */
  const copy = () => exportAs('copy', async () => {
    // Safari solo deja copiar si se pide en el mismo clic: se le entrega la imagen como promesa
    const image = requestExport('png')
    // Si falla, el error que importa es el de la imagen, no el del portapapeles
    image.catch(() => {})
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]) }
    catch (e) {
      await image
      throw e
    }
    copied.value = true
    setTimeout(() => { copied.value = false }, 3000)
  })

  return {
    id, saving, realisticFrames, url, size, background, keptBackgrounds, scenes, selected, scene, composition, ready, palette, mainError, format, scale, exporting, exportError, copied, MAX_SCENES, arrangement, takes, session, resuming,
    reset, toDocument, restore, start, startFrom, wanted, arrange, applyTemplate, snapshot, putBack, load, addScene, removeScene, bringToFront, setOwnUrl, setSource, hideAt, keepHidden, setFrame, setSize, setBackground, upload, download, copy,
  }
}
