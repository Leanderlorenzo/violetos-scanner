import names from './additives.json'
import { mark } from './marks.js'
import { reduced, buzz } from './common.js'

// Use OFF's product tags and only use label text for explicit codes, selected
// names and declarations. Missing data stays unknown.
const knownNames = [
  ['E102', /\btartrazine\b|\byellow (?:no\.? )?5\b/i],
  ['E104', /\bquinoline yellow\b/i],
  ['E110', /\bsunset yellow\b|\byellow (?:no\.? )?6\b/i],
  ['E122', /\b(?:carmoisine|azorubine)\b/i],
  ['E124', /\bponceau 4r\b/i],
  ['E129', /\ballura red\b|\bred (?:no\.? )?40\b/i],
  ['E133', /\bbrilliant blue fcf\b|\bblue (?:no\.? )?1\b/i],
  ['E132', /\bindigotine\b|\bblue (?:no\.? )?2\b/i],
  ['E127', /\berythrosine\b|\bred (?:no\.? )?3\b/i],
  ['E951', /\baspartame\b/i],
  ['E955', /\bsucralose\b/i],
  ['E950', /\bacesulfame (?:potassium|k)\b/i],
  ['E330', /\bcitric acid\b/i],
  ['E211', /\bsodium benzoate\b/i],
  ['E202', /\bpotassium sorbate\b/i],
  ['E250', /\bsodium nitrite\b/i],
]
const dyes = new Set(['E102', 'E104', 'E110', 'E122', 'E124', 'E129'])
const synthetic = new Set([...dyes, 'E127', 'E132', 'E133', 'E142', 'E151', 'E155'])
const clean = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
export function analyze(product) {
  const { ingredients, additives, count, label } = product
  const text = String(ingredients || '')
    .replaceAll('_', '')
    .replace(/\s+/g, ' ')
    .trim()
  const codes = new Set()
  const add = (s) => {
    const v = String(s)
      .replace(/^[a-z]+:/i, '')
      .replace(/[\s-]/g, '')
      .toUpperCase()
    if (/^E\d{3,4}[A-Z]{0,5}$/.test(v)) codes.add(v)
  }
  if (Array.isArray(additives)) additives.forEach(add)
  const terms = text
    .replace(/\bno\.?(?= \d)/gi, '')
    .replace(/ +/g, ' ')
    .replace(
      /\b(?:no added|no|without|free (?:of|from)|contains no)\b[^,;.()]*|\b(?:aspartame|sucralose)[ -]free\b/gi,
      '',
    )
  for (const match of terms.matchAll(/\bE[ -]?\d{3,4}[a-z]{0,4}\b/gi)) add(match[0])
  for (const [code, pattern] of knownNames) if (pattern.test(terms)) codes.add(code)
  if (codes.has('E962') && !additives?.includes('en:e951') && !/\bE[ -]?951\b/i.test(terms))
    codes.delete('E951')
  const known = [...codes]
  const total = Number.isInteger(count) && count > 0 ? Math.max(count, known.length) : known.length
  const flagged = known.filter((c) => dyes.has(c) || c === 'E951' || c === 'E962')
  const colors =
    known.some((c) => synthetic.has(c)) || /\bartificial (?:food )?colou?rs?(?:ing)?\b/i.test(terms)
  const flavor = /\bartificial(?:ly)? (?:and natural )?flavou?r/i.test(terms)
  const sweetener =
    known.some((c) => ['E950', 'E951', 'E954', 'E955', 'E961', 'E962', 'E969'].includes(c)) ||
    /\bartificial(?:ly)? sweeten/i.test(terms)
  const natural = /\bnatural flavou?r/i.test(terms)
  const entries = known
    .sort((a, b) => Number(flagged.includes(b)) - Number(flagged.includes(a)))
    .map((code) => {
      const [name, role] = names[code] || [code, '']
      return {
        name,
        detail: [name !== code ? code : '', role].filter(Boolean).join(' · ') || 'Listed additive',
        alert: flagged.includes(code),
      }
    })
  if (flavor) entries.push({ name: 'Artificial flavors', detail: 'Listed in the ingredients' })
  if (colors && !known.some((c) => synthetic.has(c)))
    entries.push({ name: 'Artificial colors', detail: 'Listed in the ingredients' })
  if (sweetener && !entries.some((e) => e.detail.includes('sweetener')))
    entries.push({ name: 'Artificial sweeteners', detail: 'Listed in the ingredients' })
  if (natural) entries.push({ name: 'Natural flavors', detail: 'Listed in the ingredients' })
  if (label) entries.push({ name: 'Rosemary extract', detail: 'Listed in the ingredients' })
  const unavailable = !total && !colors && !flavor && !sweetener && (!text || count !== 0)
  const types = [colors && 'colors', flavor && 'flavors', sweetener && 'sweeteners'].filter(Boolean)
  const descriptors =
    types.length > 2 ? types.slice(0, -1).join(', ') + ' and ' + types.at(-1) : types.join(' and ')
  const summary = flagged.length
    ? flagged.map((c) => names[c]?.[0] || c).join(', ')
    : types.length
      ? 'Artificial ' + descriptors + ' listed'
      : label
        ? 'No artificial colors or flavors listed'
        : total
          ? known.length
            ? entries[0].name + (total > 1 ? ' + ' + (total - 1) + ' more' : '')
            : total + ' listed'
          : unavailable
            ? 'Additive information incomplete'
            : 'No additives listed'
  return { summary, entries, flagged, total, known, unavailable, colors, flavor, sweetener, natural }
}
export function additivesHTML(p) {
  const info = analyze(p)
  const { summary, entries, flagged, total, known, unavailable, colors, flavor, sweetener } = info
  const missing = total - known.length
  const alert = flagged.length > 0
  const color = alert
    ? 'warn'
    : colors || flavor || sweetener
      ? 'notice'
      : unavailable
        ? 'unknown'
        : p.label || !total
          ? 'clear'
          : 'neutral'
  const warnings = [
    flagged.some((c) => dyes.has(c))
      ? '<p>The highlighted food coloring may affect activity and attention in children. <a href="https://www.gov.uk/food-labelling-and-packaging/food-and-drink-warnings" target="_blank" rel="noreferrer">UK label guidance</a></p>'
      : '',
    flagged.some((c) => c === 'E951' || c === 'E962')
      ? '<p>Contains a source of phenylalanine. This matters for people with phenylketonuria (PKU). <a href="https://www.fda.gov/food/food-additives-petitions/high-intensity-sweeteners" target="_blank" rel="noreferrer">FDA guidance</a></p>'
      : '',
  ].join('')
  return (
    '<section class="labelCheck ' +
    color +
    '"><button class=checkSummary aria-expanded="false" aria-controls="labelDetails">' +
    '<span class=checkIcon>' +
    mark(alert ? 'caution' : 'flask') +
    '</span><span class=checkName>' +
    (alert ? 'Label warning' : 'Additives & flavors') +
    '<small>' +
    clean(summary) +
    '</small></span>' +
    mark('next') +
    '</button>' +
    '<div class=checkBody id=labelDetails hidden><div class=checkInside>' +
    warnings +
    entries
      .map(
        (e) =>
          '<div class="additive ' +
          (e.alert ? 'attention' : '') +
          '"><span>' +
          clean(e.name) +
          '</span><small>' +
          clean(e.detail) +
          '</small></div>',
      )
      .join('') +
    (missing
      ? '<p>' +
        missing +
        ' more ' +
        (missing === 1 ? 'additive is' : 'additives are') +
        ' listed without a name.</p>'
      : '') +
    '<p>' +
    (p.label
      ? 'Based on the photographed ingredient list.'
      : unavailable
        ? 'This product record is incomplete. Check the package for the full list.'
        : 'Check the package for updates.') +
    ' <a href="https://world.openfoodfacts.org/data" target="_blank" rel="noreferrer">Open Food Facts</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a></p></div></div></section>'
  )
}
export function bindAdditives(el) {
  const button = el.querySelector('.checkSummary'),
    body = el.querySelector('.checkBody')
  if (!button) return
  let anim, priorScroll, settledScroll
  button.onclick = () => {
    const open = button.getAttribute('aria-expanded') !== 'true'
    const from = body.getBoundingClientRect().height
    anim?.cancel()
    button.setAttribute('aria-expanded', String(open))
    body.hidden = false
    buzz(5)
    const to = open ? body.scrollHeight : 0
    const container = el.getBoundingClientRect()
    const needed = body.getBoundingClientRect().top + to - container.bottom + 6
    const anchors = Array.from(el.querySelectorAll('.servings,.highlights,.labelCheck')).map(
      (row) => row.getBoundingClientRect().top - container.top - 5,
    )
    const destination =
      open && needed > 0 ? Math.max(0, anchors.find((a) => a >= needed) ?? anchors.at(-1)) : 0
    if (open) priorScroll = el.scrollTop
    const dest = open
      ? el.scrollTop + destination
      : Math.abs(el.scrollTop - settledScroll) < 3
        ? priorScroll
        : el.scrollTop
    if (open) settledScroll = dest
    if (reduced.matches) {
      body.hidden = !open
      el.scrollTop = dest
      return
    }
    const initial = el.scrollTop
    let touched = false
    const stop = () => {
      touched = true
    }
    const stopListen = () => {
      el.removeEventListener('pointerdown', stop)
      el.removeEventListener('wheel', stop)
    }
    el.addEventListener('pointerdown', stop, { passive: true })
    el.addEventListener('wheel', stop, { passive: true })
    anim = body.animate([{ height: from + 'px' }, { height: to + 'px' }], {
      duration: open ? 310 : 225,
      easing: 'cubic-bezier(.21,.78,.24,1)',
    })
    const job = anim
    function adjust() {
      if (anim !== job || touched || job.playState !== 'running') return
      const p = job.effect.getComputedTiming().progress || 0
      el.scrollTop = initial + (dest - initial) * p
      requestAnimationFrame(adjust)
    }
    job.oncancel = stopListen
    job.onfinish = () => {
      stopListen()
      if (anim === job) {
        body.hidden = !open
        if (!touched) el.scrollTop = dest
      }
    }
    requestAnimationFrame(adjust)
  }
}
