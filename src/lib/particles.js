// * Canvas particle maths for confetti and snow. No DOM here, so it is testable and the
// * drawing code (FunLayer) stays tiny. Written by hand to avoid a dependency.

export const CONFETTI_COLORS = ['#a78bfa', '#f472b6', '#facc15', '#34d399', '#38bdf8']

// * `rand` is injectable for tests. Pieces burst upward from the origin, then fall.
export function makeConfetti(count, width, height, rand = Math.random, origin = { x: 0.5, y: 0.35 }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (-Math.PI / 2) + (rand() - 0.5) * Math.PI * 1.1
    const speed = (0.35 + rand() * 0.6) * Math.min(width, 520) / 90
    return {
      x: origin.x * width, y: origin.y * height,
      vx: Math.cos(angle) * speed * 2.2, vy: Math.sin(angle) * speed * 2.6,
      size: 5 + rand() * 5, rot: rand() * 6.28, vr: (rand() - 0.5) * 0.35,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length], life: 0,
    }
  })
}

export function stepConfetti(pieces, dt, height) {
  for (const p of pieces) {
    p.vy += 0.18 * dt
    p.vx *= 0.995
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life += dt
  }
  return pieces.filter(p => p.y < height + 20 && p.life < 140)
}

// * Flake count scales with screen area and is capped, so a phone does little work.
export const flakeCount = (width, height) => Math.max(14, Math.min(70, Math.round((width * height) / 14000)))

export function makeFlakes(count, width, height, rand = Math.random) {
  return Array.from({ length: count }, () => ({
    x: rand() * width, y: rand() * height, r: 1 + rand() * 2.2,
    speed: 0.25 + rand() * 0.55, drift: (rand() - 0.5) * 0.3, phase: rand() * 6.28,
  }))
}

export function stepFlakes(flakes, dt, width, height) {
  for (const f of flakes) {
    f.phase += 0.02 * dt
    f.y += f.speed * dt
    f.x += (f.drift + Math.sin(f.phase) * 0.25) * dt
    if (f.y > height + 4) { f.y = -4; f.x = Math.random() * width }
    if (f.x > width + 4) f.x = -4
    if (f.x < -4) f.x = width + 4
  }
  return flakes
}

// * Wristband-shaped confetti for festival season: long thin strips.
export function makeWristbands(count, width, height, rand = Math.random, origin) {
  return makeConfetti(count, width, height, rand, origin).map(p => ({ ...p, band: true, w: 18, h: 5 }))
}

// * Small fireworks: a few radial bursts in the upper half of the screen.
export function makeFireworks(width, height, rand = Math.random, bursts = 3) {
  const out = []
  for (let b = 0; b < bursts; b++) {
    const cx = width * (0.2 + rand() * 0.6), cy = height * (0.15 + rand() * 0.3)
    const color = CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length)]
    const delay = b * 18
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, v = 1.4 + rand() * 1.6
      out.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, life: -delay, max: 55 + rand() * 20 })
    }
  }
  return out
}
export function stepSparks(sparks, dt) {
  for (const s of sparks) {
    s.life += dt
    if (s.life <= 0) continue
    s.vy += 0.03 * dt; s.vx *= 0.985; s.vy *= 0.985
    s.x += s.vx * dt; s.y += s.vy * dt
  }
  return sparks.filter(s => s.life < s.max)
}

// * Hearts drifting up from the bottom of the screen.
export function makeHearts(count, width, height, rand = Math.random) {
  return Array.from({ length: count }, () => ({
    x: rand() * width, y: height + 10 + rand() * 40, vy: -(1.2 + rand() * 1.6),
    size: 10 + rand() * 10, phase: rand() * 6.28, life: 0,
  }))
}
export function stepHearts(hearts, dt) {
  for (const h of hearts) { h.life += dt; h.phase += 0.06 * dt; h.y += h.vy * dt; h.x += Math.sin(h.phase) * 0.5 * dt }
  return hearts.filter(h => h.y > -30 && h.life < 220)
}

// * One bat crossing the screen left to right (or right to left) with flapping wings.
export function makeBat(width, height, rand = Math.random) {
  const dir = rand() < 0.5 ? 1 : -1
  return { x: dir === 1 ? -30 : width + 30, y: height * (0.15 + rand() * 0.4), vx: dir * (1.6 + rand()), phase: 0, base: 0, dir }
}
export function stepBat(bat, dt, width) {
  bat.x += bat.vx * dt; bat.phase += 0.35 * dt; bat.base += 0.03 * dt
  bat.y += Math.sin(bat.base * 4) * 0.5 * dt
  return bat.x > -40 && bat.x < width + 40 ? bat : null
}
