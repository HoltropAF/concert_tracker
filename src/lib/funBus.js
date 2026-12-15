// * Tiny event channel so any code can ask for an effect without importing React:
// * fun.confetti(), fun.pulse(). FunLayer (mounted once) listens and draws.
const handlers = new Map()
export const onFun = (type, fn) => {
  if (!handlers.has(type)) handlers.set(type, new Set())
  handlers.get(type).add(fn)
  return () => handlers.get(type)?.delete(fn)
}
export const emitFun = (type, detail) => handlers.get(type)?.forEach(fn => fn(detail))
export const fun = { confetti: detail => emitFun('confetti', detail), logo: () => emitFun('logo') }
