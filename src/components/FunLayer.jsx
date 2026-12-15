import { useEffect, useRef } from 'react'
import { canPlay, buzz, watchSystemMotion, subscribeFunPrefs, setFunPref, getFunPrefs } from '../lib/funPrefs'
import { makeConfetti, stepConfetti, flakeCount, makeFlakes, stepFlakes, makeWristbands, makeFireworks, stepSparks, makeHearts, stepHearts, makeBat, stepBat } from '../lib/particles'
import { subscribePreview } from '../lib/seasons'
import { seasonIsOn } from '../lib/seasonState'
import { onFun, emitFun, fun } from '../lib/funBus'
import { createSequenceMatcher, isTypingTarget } from '../lib/eggs'
import { EGG_LINES } from '../lib/funCopy'

// * One fixed, click-through canvas draws every particle effect (confetti, snow, fireworks,
// * hearts, wristbands and the Halloween bat), so there is a single animation loop, no layout
// * cost and nothing to jump. The loop only runs while something is on screen, and snow
// * pauses while the tab is hidden.
export default function FunLayer() {
  const canvasRef = useRef(null)
  const state = useRef({ confetti: [], flakes: [], sparks: [], hearts: [], bat: null, raf: 0, last: 0, size: { w: 0, h: 0 }, dpr: 1 })

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext?.('2d')
    if (!canvas || !ctx) return undefined
    const s = state.current
    const stopWatching = watchSystemMotion()

    const resize = () => {
      s.dpr = Math.min(window.devicePixelRatio || 1, 2)
      s.size = { w: window.innerWidth, h: window.innerHeight }
      canvas.width = Math.round(s.size.w * s.dpr)
      canvas.height = Math.round(s.size.h * s.dpr)
    }
    resize()

    const snowWanted = () => seasonIsOn('snow') && !document.hidden
    const clear = () => ctx.clearRect(0, 0, canvas.width, canvas.height)

    const frame = now => {
      s.raf = 0
      if (!canPlay('animations')) { s.confetti = []; s.flakes = []; s.sparks = []; s.hearts = []; s.bat = null; clear(); return }
      const dt = Math.min(3, (now - (s.last || now)) / 16.7)
      // Roughly 30 fps is plenty for snow and saves battery.
      if (now - s.last < 30 && s.last) { s.raf = requestAnimationFrame(frame); return }
      s.last = now
      const { w, h } = s.size
      const snow = snowWanted()
      if (snow && s.flakes.length === 0) s.flakes = makeFlakes(flakeCount(w, h), w, h)
      if (!snow) s.flakes = []
      s.confetti = stepConfetti(s.confetti, dt, h)
      stepFlakes(s.flakes, dt, w, h)
      s.sparks = stepSparks(s.sparks, dt)
      s.hearts = stepHearts(s.hearts, dt)
      if (s.bat) s.bat = stepBat(s.bat, dt, w)
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.strokeStyle = 'rgba(130,120,200,0.45)'; ctx.lineWidth = 0.6 // keeps flakes visible on light backgrounds
      for (const f of s.flakes) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); ctx.stroke() }
      for (const p of s.confetti) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        if (p.band) { ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-p.w / 2 + 3, -p.h / 2, 2, p.h) }
        else ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6)
        ctx.restore()
      }
      for (const k of s.sparks) {
        if (k.life <= 0) continue
        ctx.globalAlpha = Math.max(0, 1 - k.life / k.max); ctx.fillStyle = k.color
        ctx.beginPath(); ctx.arc(k.x, k.y, 2, 0, 6.283); ctx.fill()
      }
      ctx.fillStyle = '#fb7185'
      for (const hh of s.hearts) {
        const z = hh.size; ctx.globalAlpha = Math.max(0, Math.min(1, hh.y / 120 + 0.3))
        ctx.beginPath(); ctx.moveTo(hh.x, hh.y + z * 0.35)
        ctx.bezierCurveTo(hh.x - z, hh.y - z * 0.3, hh.x - z * 0.5, hh.y - z * 0.9, hh.x, hh.y - z * 0.4)
        ctx.bezierCurveTo(hh.x + z * 0.5, hh.y - z * 0.9, hh.x + z, hh.y - z * 0.3, hh.x, hh.y + z * 0.35); ctx.fill()
      }
      ctx.globalAlpha = 1
      if (s.bat) {
        const b = s.bat, flap = Math.sin(b.phase) * 8
        ctx.fillStyle = '#1b1426'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 4, 6, 0, 0, 6.283); ctx.fill()
        for (const side of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(b.x, b.y - 2)
          ctx.quadraticCurveTo(b.x + side * 12, b.y - 10 - flap, b.x + side * 20, b.y - 2 - flap)
          ctx.quadraticCurveTo(b.x + side * 13, b.y + 1, b.x + side * 9, b.y + 4)
          ctx.quadraticCurveTo(b.x + side * 5, b.y + 1, b.x, b.y + 4); ctx.fill()
        }
      }
      if (s.confetti.length || s.flakes.length || s.sparks.length || s.hearts.length || s.bat) s.raf = requestAnimationFrame(frame)
      else { s.last = 0; clear() }
    }
    const ensureLoop = () => { if (!s.raf) s.raf = requestAnimationFrame(frame) }
    const refresh = () => {
      if (snowWanted() || s.confetti.length || s.sparks.length || s.hearts.length || s.bat) ensureLoop()
      else { s.flakes = []; if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0 } clear() }
    }

    let lastBurst = 0
    const offConfetti = onFun('confetti', ({ count = 70 } = {}) => {
      if (!canPlay('celebrations')) return
      if (performance.now() - lastBurst < 1200) return // a milestone and a badge together share one burst
      lastBurst = performance.now()
      s.confetti = s.confetti.concat(makeConfetti(Math.min(count, 120), s.size.w, s.size.h)).slice(-160)
      ensureLoop()
    })
    const addHearts = () => { s.hearts = s.hearts.concat(makeHearts(14, s.size.w, s.size.h)).slice(-40); ensureLoop() }
    const seasonal = fn => detail => { if (canPlay('seasonal')) fn(detail) }
    const offSeasonal = [
      onFun('wristbands', seasonal(() => { s.confetti = s.confetti.concat(makeWristbands(60, s.size.w, s.size.h)).slice(-160); ensureLoop() })),
      onFun('fireworks', seasonal(() => { s.sparks = s.sparks.concat(makeFireworks(s.size.w, s.size.h)); ensureLoop() })),
      onFun('hearts', seasonal(addHearts)),
      onFun('rate', seasonal(({ n, max } = {}) => { if (n === max && seasonIsOn('valentine')) addHearts() })),
      onFun('bat', seasonal(() => { if (!s.bat) { s.bat = makeBat(s.size.w, s.size.h); ensureLoop() } })),
    ]
    // Halloween: now and then a bat flies across, only while the tab is visible.
    const batTimer = setInterval(() => {
      if (!document.hidden && seasonIsOn('halloween') && Math.random() < 0.6) emitFun('bat')
    }, 25000)
    const offPrefs = subscribeFunPrefs(refresh)
    const offPreview = subscribePreview(refresh)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('resize', resize)
    refresh()

    // Konami code: harmless surprise, never blocks typing or navigation.
    const feed = createSequenceMatcher()
    const onKey = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      if (feed(e.key)) {
        setFunPref('eggKonami', true)
        emitFun('toast', { message: EGG_LINES.konami })
        emitFun('confetti', { count: 110 })
        buzz('celebrate')
      }
    }
    window.addEventListener('keydown', onKey)

    // The app title reacts to taps: a small wiggle and a tick.
    let taps = 0
    const onClick = e => {
      const logo = e.target?.closest?.('[data-fun-logo]')
      if (!logo) return
      buzz('tick')
      if (canPlay('animations')) {
        logo.classList.remove('fun-wiggle'); void logo.offsetWidth; logo.classList.add('fun-wiggle')
      }
      taps += 1
      if (taps === 5) { setFunPref('eggLogo', true); emitFun('toast', { message: EGG_LINES.logo }) }
    }
    document.addEventListener('click', onClick)

    return () => {
      offConfetti(); offPrefs(); offPreview(); stopWatching(); offSeasonal.forEach(off => off()); clearInterval(batTimer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
      if (s.raf) cancelAnimationFrame(s.raf)
      s.raf = 0; s.last = 0; s.confetti = []; s.flakes = []; s.sparks = []; s.hearts = []; s.bat = null
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden="true" data-fun-canvas="" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 450 }} />
}

export { fun, setFunPref, getFunPrefs }
