import { centerBy, guides, type Axis, type Guide, type Moving } from '~~/shared/centering'

/** Lo que tarda en irse una Guía cuando no hay un arrastre que la mantenga */
const LINGER = 1000
let timer: ReturnType<typeof setTimeout> | undefined

/** Centrar Escenas y mostrar las Guías. Es del editor: nada de esto se guarda ni se exporta. */
export function useCentering() {
  const { scenes, size } = useStudio()
  /** Lo que se está moviendo; null si no hay que mostrar Guías */
  const moving = useState<Moving | null>('moving', () => null)

  const shown = computed<Guide[]>(() => {
    const what = moving.value
    if (what === null || (what !== 'group' && !scenes.value[what])) return []
    return guides(scenes.value, what, size.value)
  })
  /** Para lectores de pantalla */
  const spoken = computed(() => shown.value.map(({ axis, target }) => {
    const direction = axis === 'x' ? 'en horizontal' : 'en vertical'
    if (target === 'scene') return `Alineada ${direction} con otra escena`
    return `${moving.value === 'group' ? 'Conjunto centrado' : 'Centrada'} ${direction}`
  }).join('. '))

  /** Mueve una Escena o el Conjunto. `from` son las posiciones de partida, si no son las actuales. */
  function shift(what: Moving, by: { x: number, y: number }, from: { x: number, y: number }[] = scenes.value) {
    scenes.value.forEach((s, i) => {
      if (what !== 'group' && what !== i) return
      const { x, y } = from[i]!
      s.x = x + by.x
      s.y = y + by.y
    })
  }

  function hold(what: Moving) {
    clearTimeout(timer)
    moving.value = what
  }
  function release() {
    clearTimeout(timer)
    moving.value = null
  }
  function flash(what: Moving) {
    hold(what)
    timer = setTimeout(release, LINGER)
  }

  const isCentered = (what: Moving, axes: Axis[]) => {
    const found = guides(scenes.value, what, size.value).filter(g => g.target === 'composition')
    return axes.every(axis => found.some(g => g.axis === axis))
  }
  function center(what: Moving, axes: Axis[]) {
    shift(what, centerBy(scenes.value, what, size.value, axes))
    flash(what)
  }

  return { shown, spoken, shift, hold, release, flash, isCentered, center }
}
