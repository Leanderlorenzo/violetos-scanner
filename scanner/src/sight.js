import { pen } from './marks.js'
import { spring, reduced, clamp } from './common.js'

// Individually stamped corners leave a light second trace of the nib.
// Cache the ink but integrate the reticle separately from the camera stream.
const edges = new Map()
function swatch(n, line) {
  const key = n + (line ? 3 : 0)
  if (edges.has(key)) return edges.get(key)
  const c = document.createElement('canvas')
  c.width = line ? 816 : 124
  c.height = line ? 34 : 124
  const l = pen(c.getContext('2d'), n, line ? '#ff562c' : '#fff', 3)
  if (line) {
    l([5, 6, 32, 5, 75, 6, 117, 5, 148, 5, 191, 6, 225, 5, 266, 6], 1.3)
    l([9, 7, 38, 6, 81, 7, 123, 6, 169, 6], 0.42)
  } else {
    l([5, 36, 5, 22, 6, 10, 8, 6, 13, 5, 26, 5, 36, 5], 1.87)
    l([7, 29, 6, 16, 7, 9, 13, 6, 29, 7], 0.73)
  }
  edges.set(key, c)
  return c
}
export function sight(canvas) {
  const g = canvas.getContext('2d')
  let lock = null,
    raf,
    prev = null
  function draw(t) {
    raf = requestAnimationFrame(draw)
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || document.hidden || canvas.hidden) return
    const still = reduced.matches
    const k = still ? 0 : Math.floor(t / 145) % 3
    const side = Math.min(w * 0.73, h * 1.33)
    const phase = lock ? Math.max(0, (t - lock.t) / 1000) : 0
    const snap = lock ? (still ? 1 : spring(phase, 18.8, 11)) : 0
    const sx = w * 0.5 + (lock ? (lock.x - 0.5) * w * snap : 0)
    const sy = h * 0.5 + (lock ? (lock.y - 0.5) * h * snap : 0)
    const rw = side + (lock ? (w * lock.w - side) * snap : still ? 0 : Math.sin(t * 0.0033) * 2)
    const rh = side * 0.537 + (lock ? (h * lock.h - side * 0.537) * snap : 0)
    const status = [w, h, k, rw, rh].join(',')
    if (prev === status && ((lock && phase > 0.5) || still)) return
    prev = status
    if (canvas.width !== w * 2 || canvas.height !== h * 2) {
      canvas.width = w * 2
      canvas.height = h * 2
    }
    g.setTransform(2, 0, 0, 2, 0, 0)
    g.clearRect(0, 0, w, h)
    const size = Math.min(w * 0.114, rh * 0.43)
    for (let x of [-1, 1])
      for (let y of [-1, 1]) {
        g.save()
        g.translate(sx + (x * rw) / 2, sy + (y * rh) / 2)
        g.scale(-x, -y)
        g.drawImage(
          swatch((k + (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)) % 3, false),
          -size * 0.13,
          -size * 0.13,
          size,
          size,
        )
        g.restore()
      }
    if (lock && !still && phase < 0.38) {
      const f = clamp(phase / 0.38),
        arc = 1 - (1 - f) ** 3
      g.save()
      g.globalAlpha = (1 - f * f) * Math.min(1, 12 * f)
      for (const sign of [-1, 1]) {
        g.save()
        g.translate(sx + sign * (rw * 0.5 + 6 + arc * 12), sy - rh * 0.48 - arc * 11)
        g.scale(sign, 1)
        const nib = pen(g, k + 81, 'white', 2)
        nib([1, -1, 3 + arc * 4, -4 - arc * 5], 0.87)
        nib([4, 2, 8 + arc * 3, 1], 0.73)
        nib([-3, -3, -4, -6 - arc * 2], 0.68)
        g.restore()
      }
      g.restore()
    }
    if (!lock && !still) {
      const p = t * 0.0031
      g.globalAlpha = 0.77 + 0.17 * Math.cos(p)
      g.drawImage(swatch(k, true), sx - rw * 0.464, sy + rh * 0.39 * Math.sin(p) - 5, rw * 0.928, 10)
      g.globalAlpha = 1
    }
  }
  raf = requestAnimationFrame(draw)
  return {
    focus: (box) => {
      lock = box ? { ...box, t: performance.now() } : null
      prev = null
    },
    stop() {
      cancelAnimationFrame(raf)
    },
  }
}
export function locate(result, w, h) {
  const ps = Object.values(result.position)
  const xs = ps.map((p) => p.x / w),
    ys = ps.map((p) => p.y / h)
  return {
    text: result.text,
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
    w: clamp(Math.max(...xs) - Math.min(...xs) + 0.14, 0.19, 0.95),
    h: clamp(Math.max(...ys) - Math.min(...ys) + 0.079, 0.128, 0.92),
  }
}
