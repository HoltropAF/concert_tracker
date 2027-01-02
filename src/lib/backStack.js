// One back press closes only the foremost thing, never every open layer. The level says what
// lies on top (a pop-up over a page), whatever order the components happened to mount in.
export const LEVEL = { home: 0, page: 1, step: 2, popup: 3, inner: 4 }

export function createBackStack(){
  const entries=[]
  let discardPop = false
  return {
    add(callback, level = LEVEL.page){const entry={callback,level};entries.push(entry);return ()=>{const i=entries.indexOf(entry);if(i>=0)entries.splice(i,1)}},
    discardNextPop(){discardPop = true},
    back(){
      if (discardPop) { discardPop = false; return }
      entries.reduce((top, entry) => !top || entry.level >= top.level ? entry : top, null)?.callback()
    },
    get size(){return entries.length},
  }
}
