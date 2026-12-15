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
