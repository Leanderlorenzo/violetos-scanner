export const app = document.querySelector('#app'),
  sheet = document.querySelector('#sheet')
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const reduced = matchMedia('(prefers-reduced-motion:reduce)')
export function spring(x, f = 17, d = 7) {
  return 1 - Math.exp(-d * x) * (Math.cos(f * x) + (d / f) * Math.sin(f * x))
}
export function buzz(ms = 8) {
  if (!reduced.matches && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms)
}
export const $ = (s) => app.querySelector(s)
sheet.addEventListener('click', (e) => {
  if (e.target === sheet || e.target.closest('[data-close]')) sheet.close()
})

let ctx, master
function prime() {
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try {
      ctx = new Audio()
    } catch {
      return
    }
    master = ctx.createGain()
    master.gain.value = 0.78
    master.connect(ctx.destination)
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
  return ctx
}
for (const e of ['pointerdown', 'keydown', 'touchend'])
  addEventListener(e, prime, { capture: true, passive: true })
export function tone(freq = 140, volume = 0.09, time = 0.12, end = 50, delay = 0) {
  if (!ctx) return
  const t = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    g = ctx.createGain()
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(end, t + time * 0.9)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(volume, t + 0.003)
  g.gain.exponentialRampToValueAtTime(0.0001, t + time)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + time + 0.02)
}
let hiss
export function friction(freq, gain, length = 0.15, delay = 0) {
  if (!ctx) return
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const a = hiss.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  }
  const t = ctx.currentTime + delay,
    src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    v = ctx.createGain()
  src.buffer = hiss
  src.loop = true
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = 1.7
  v.gain.setValueAtTime(0, t)
  v.gain.linearRampToValueAtTime(gain, t + 0.013)
  v.gain.exponentialRampToValueAtTime(0.0001, t + length)
  src.connect(filter).connect(v).connect(master)
  src.start(t, Math.random())
  src.stop(t + length)
}
