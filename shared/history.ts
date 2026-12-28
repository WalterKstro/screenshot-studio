/** Historial de la Composición en curso: cómo estaba en cada paso. Solo vive en el editor. */
export type History<T> = { past: T[], present: T, future: T[] }

/** Pasos que se recuerdan */
export const MAX_STEPS = 100

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] })

/**
 * Anota cómo quedó todo. Si para `same` nada cambió, solo pone al día el presente:
 * así una Captura que llega no es un paso, pero deshacer tampoco la pierde.
 */
export function recordStep<T>(history: History<T>, next: T, same: (a: T, b: T) => boolean): History<T> {
  if (same(history.present, next)) return { ...history, present: next }
  return { past: [...history.past, history.present].slice(-MAX_STEPS), present: next, future: [] }
}

/** Con el Historial vacío en esa dirección, devuelve el mismo. */
export function undoStep<T>(history: History<T>): History<T> {
  const present = history.past.at(-1)
  if (present === undefined) return history
  return { past: history.past.slice(0, -1), present, future: [history.present, ...history.future] }
}

export function redoStep<T>(history: History<T>): History<T> {
  const [present, ...future] = history.future
  if (present === undefined) return history
  return { past: [...history.past, history.present], present, future }
}
