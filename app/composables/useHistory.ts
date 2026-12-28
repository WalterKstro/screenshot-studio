import { recordStep, redoStep, startHistory, undoStep, type History } from '~~/shared/history'

/** Un selector de color abierto cambia sin que haya un botón ni una tecla pulsados en la página */
const COLOR_PAUSE = 500
/** El servidor borra a las 24 h las imágenes que nadie usa: antes de eso se deja de confiar en ellas */
const IMAGES_LAST = 12 * 3_600_000

type Step = StudioSnapshot & { date: number }

const history = shallowRef<History<Step> | null>(null)
// Mientras algo siga pulsado, todo lo que cambia es un mismo paso
const held = new Set<string>()
let timer: ReturnType<typeof setTimeout> | undefined

/** Lo que decidió la persona, sin lo que llega después: Capturas, avances y errores. */
const decided = ({ url, size, background, takes, scenes }: Step) => JSON.stringify([url, size, background, takes,
  scenes.map(({ capture: _capture, before: _before, status: _status, error: _error, address: _address, ...rest }) => rest)])
const same = (a: Step, b: Step) => decided(a) === decided(b)

/** Deshacer y rehacer en el editor. */
export function useHistory() {
  const { snapshot, putBack } = useStudio()
  const canUndo = computed(() => !!history.value?.past.length)
  const canRedo = computed(() => !!history.value?.future.length)
  const message = useState('historyMessage', () => '')

  function record() {
    clearTimeout(timer)
    const now = { ...snapshot(), date: Date.now() }
    history.value = history.value ? recordStep(history.value, now, same) : startHistory(now)
  }
  function begin() {
    clearTimeout(timer)
    held.clear()
    history.value = null
    message.value = ''
    record()
  }

  /** Se vuelve al editor con la misma Composición: lo que cambió fuera es un paso más. */
  function resume() {
    held.clear()
    record()
  }

  /** Algo cambió: se anota ya, o al soltar lo que esté pulsado. */
  function changed() {
    clearTimeout(timer)
    if (held.size) return
    if ((document.activeElement as HTMLInputElement | null)?.type === 'color') timer = setTimeout(record, COLOR_PAUSE)
    else record()
  }

  function travel(move: typeof undoStep, done: string) {
    // A medio arrastre no hay un paso al que volver
    if (!history.value || held.has('pointer')) return
    record()
    const next = move(history.value)
    if (next === history.value) return
    history.value = next
    putBack(next.present, Date.now() - next.present.date > IMAGES_LAST)
    message.value = done
  }
  const undo = () => travel(undoStep, 'Cambio deshecho')
  const redo = () => travel(redoStep, 'Cambio rehecho')

  function onKeydown(event: KeyboardEvent) {
    const key = event.key.toLowerCase()
    if ((event.metaKey || event.ctrlKey) && !event.altKey && (key === 'z' || key === 'y')) {
      const target = event.target as HTMLElement
      // Al escribir, el atajo es del campo; con una ventana abierta, de nadie
      if (target.matches('input:not([type=range], [type=radio], [type=checkbox], [type=color], [type=file]), textarea, select') || document.querySelector('dialog[open]')) return
      event.preventDefault()
      if (key === 'y' || event.shiftKey) redo()
      else undo()
      return
    }
    if (!event.metaKey && !event.ctrlKey) held.add(event.code)
  }
  function release(what: string) {
    // Después de que cada control haya atendido el mismo evento
    if (held.delete(what) && !held.size) setTimeout(changed)
  }
  const onKeyup = (event: KeyboardEvent) => release(event.code)
  const onPointerdown = () => { held.add('pointer') }
  const onPointerup = () => release('pointer')
  // Al salir de la ventana, lo que se suelte ya no se sabrá. También llega cuando un control pierde el foco: eso no cuenta
  const onBlur = (event: Event) => { if (event.target === window && held.size) { held.clear(); changed() } }

  const listeners = { keydown: onKeydown, keyup: onKeyup, pointerdown: onPointerdown, pointerup: onPointerup, pointercancel: onPointerup, blur: onBlur }
  function listen() {
    for (const [name, listener] of Object.entries(listeners)) window.addEventListener(name, listener as EventListener, { capture: true })
    return () => {
      clearTimeout(timer)
      for (const [name, listener] of Object.entries(listeners)) window.removeEventListener(name, listener as EventListener, { capture: true })
    }
  }

  return { canUndo, canRedo, message, begin, resume, changed, undo, redo, listen }
}
