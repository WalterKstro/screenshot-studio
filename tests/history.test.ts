import { expect, it } from 'vitest'
import { MAX_STEPS, recordStep, redoStep, startHistory, undoStep, type History } from '../shared/history'

// `decided` es lo que eligió la persona; `arrived`, lo que llega después, como una Captura
type State = { decided: number, arrived?: string }
const same = (a: State, b: State) => a.decided === b.decided
const record = (h: History<State>, next: State) => recordStep(h, next, same)
const steps = (...values: number[]) => values.map(decided => ({ decided })).reduce(record, startHistory<State>({ decided: 0 }))

it('deshace y rehace en orden', () => {
  let h = steps(1, 2)
  h = undoStep(h)
  expect(h.present.decided).toBe(1)
  h = undoStep(h)
  expect(h.present.decided).toBe(0)
  h = redoStep(redoStep(h))
  expect(h.present.decided).toBe(2)
})

it('en los extremos no hace nada', () => {
  const h = steps(1)
  expect(redoStep(h)).toBe(h)
  const start = undoStep(h)
  expect(undoStep(start)).toBe(start)
})

it('un cambio nuevo descarta lo que se podía rehacer', () => {
  const h = record(undoStep(steps(1, 2)), { decided: 3 })
  expect(h.future).toEqual([])
  expect(undoStep(h).present.decided).toBe(1)
})

it('lo que llega después no es un paso ni borra lo que se puede rehacer, y no se pierde al deshacer', () => {
  let h = record(undoStep(steps(1, 2)), { decided: 1, arrived: 'captura' })
  expect(h.past).toHaveLength(1)
  expect(h.future).toHaveLength(1)
  h = undoStep(redoStep(h))
  expect(h.present).toEqual({ decided: 1, arrived: 'captura' })
})

it('olvida los pasos más viejos', () => {
  const h = steps(...Array.from({ length: MAX_STEPS + 5 }, (_, i) => i + 1))
  expect(h.past).toHaveLength(MAX_STEPS)
  expect(h.past[0]!.decided).toBe(5)
})
