import { brush } from './ink.js'
import { reduced } from './common.js'

// Tiny pen studies at 4x resolution. Each impression has its own registration,
// with a fast light pass over the original marks and a little nib drag.
const impressions = new Map()
export function pen(ctx, seed, color, scale = 4) {
  const { rand, dab } = brush(ctx, seed * 19087 + 71, color)
  const noise = () => rand() * 2 - 1
  function stroke(coords, r = 0.92) {
    for (let pass = 0; pass < 2; pass++) {
      let x, y
      const jitter = pass ? 0.66 : 0.32
      let n = 0
      for (let j = 0; j < coords.length; j += 2) {
        const a = (coords[j] + jitter * noise()) * scale,
          b = (coords[j + 1] + jitter * noise()) * scale
        if (j) {
          const l = Math.ceil(Math.hypot(x - a, y - b) * 0.88)
          for (let i = 0; i <= l; i++, n++) {
            const t = i / l,
              drift = (0.13 * Math.sin(0.23 * n + seed) + 0.042 * noise()) * scale
            dab(
              x + (a - x) * t + drift,
              y + (b - y) * t + 0.56 * drift,
              r * scale * (pass ? 0.41 : 1) * (0.92 + 0.105 * Math.sin(0.18 * n) + 0.045 * noise()),
              pass ? 0.69 : 1,
            )
          }
        }
        x = a
        y = b
      }
    }
  }
  return stroke
}
function glyph(name, frame, color) {
  const key = name + frame + color
  if (impressions.has(key)) return impressions.get(key)
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const l = pen(c.getContext('2d'), frame + name.length, color)
  const circle = (x, y, r) =>
    l(Array.from({ length: 24 }, (_, i) => [x + Math.cos(i * 0.28) * r, y + Math.sin(i * 0.28) * r]).flat())
  const bolt = () => l([17, 3, 7, 18, 15, 17, 13, 29, 25, 12, 17, 13, 19, 3], 1.18)
  switch (name) {
    case 'drop':
      l([16, 4, 23, 14, 25, 19, 24, 24, 20, 27, 16, 28, 10, 26, 7, 22, 7, 17, 11, 10, 17, 3])
      l([11, 19, 12, 22, 15, 24])
      break
    case 'energy':
      bolt()
      break
    case 'sugar':
      l([4, 11, 16, 5, 28, 11, 28, 22, 16, 28, 4, 22, 4, 11, 16, 17, 27, 11])
      l([16, 17, 16, 28])
      l([20, 19, 25, 16, 20, 23, 25, 20], 0.7)
      break
    case 'grain':
      l([5, 28, 25, 7])
      for (let i = 0; i < 3; i++) {
        let x = 9 + 5 * i,
          y = 24 - 5 * i
        l([x, y, x - 2, y - 6, x, y - 10, x + 2, y - 6, x, y])
        l([x, y, x + 6, y + 1, x + 10, y - 2, x + 5, y - 3, x, y])
      }
      l([22, 11, 23, 6, 28, 3, 27, 8, 22, 11])
      break
    case 'egg':
      l([17, 4, 21, 6, 25, 14, 26, 20, 24, 25, 20, 28, 14, 28, 9, 26, 6, 21, 7, 15, 10, 9, 14, 5, 18, 4])
      circle(16, 19, 4.5)
      break
    case 'salt':
      l([6, 23, 10, 12, 22, 12, 26, 24, 24, 27, 8, 27, 6, 23])
      l([9, 11, 10, 6, 14, 4, 20, 5, 23, 7, 23, 12, 9, 11])
      l([14, 8, 14, 8])
      l([18, 8, 18, 8])
      l([11, 19, 10, 23])
      break
    case 'apps':
      for (let x of [4, 18])
        for (let y of [4, 18])
          l(
            [
              x + 3,
              y,
              x + 9,
              y,
              x + 10,
              y + 2,
              x + 10,
              y + 9,
              x + 8,
              y + 10,
              x + 1,
              y + 10,
              x,
              y + 8,
              x,
              y + 1,
              x + 4,
              y,
            ],
            1.04,
          )
      break
    case 'next':
      l([12, 6, 22, 16, 12, 26], 1.5)
      break
    case 'cross':
      l([7, 7, 25, 25], 1.24)
      l([25, 7, 7, 25], 1.24)
      break
    case 'camera':
      l([5, 10, 10, 10, 12, 6, 19, 6, 22, 10, 27, 10, 29, 13, 29, 24, 25, 26, 5, 26, 3, 23, 3, 12, 6, 10])
      circle(16, 17, 5.3)
      break
    case 'flask':
      l([10, 4, 22, 4])
      l([12, 5, 12, 13, 5, 24, 6, 27, 25, 27, 27, 25, 20, 13, 20, 4], 1.15)
      l([9, 18, 13, 17, 18, 19, 23, 18])
      l([14, 22, 14.9, 22.4], 1.2)
      l([19, 24, 19.4, 23.5])
      break
    case 'caution':
      l([15, 5, 17, 5, 29, 25, 27, 27, 5, 27, 3, 25, 15, 5], 1.25)
      l([16, 12, 16, 18], 1.28)
      l([16, 22, 16, 22.6], 1.45)
      break
    case 'scan':
      for (let x of [-1, 1])
        for (let y of [-1, 1])
          l([16 + 6 * x, 16 + 12 * y, 16 + 11 * x, 16 + 12 * y, 16 + 12 * x, 16 + 6 * y])
      for (let x of [9, 13, 16, 21, 24]) l([x, 10, x, 22], x === 16 ? 1.45 : 0.8)
      break
    default:
      circle(16, 16, 11)
      l([11, 16, 21, 16])
      l([16, 11, 16, 21])
  }
  impressions.set(key, c)
  return c
}
export const mark = (name) =>
  '<canvas class="scribble" width="128" height="128" data-mark="' + name + '" aria-hidden="true"></canvas>'
export function register(root) {
  let list = [],
    f = 0,
    timer
  const paint = () => {
    if (!document.hidden)
      for (const [c, i] of list) {
        const frame = reduced.matches ? 0 : (f + i) % 3
        const g = c.getContext('2d')
        g.clearRect(0, 0, 128, 128)
        g.drawImage(glyph(c.dataset.mark, frame, '#151515'), 0, 0)
      }
    f++
  }
  const refresh = () => {
    list = Array.from(root.querySelectorAll('canvas[data-mark]'), (c, i) => [c, i])
    paint()
  }
  refresh()
  timer = setInterval(() => {
    if (!reduced.matches) paint()
  }, 145)
  return { refresh, stop: () => clearInterval(timer) }
}
