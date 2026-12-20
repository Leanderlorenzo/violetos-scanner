import { additivesHTML, bindAdditives } from './additives.js'
import box from './berry.jpg'
import { mark } from './marks.js'
import { reduced, buzz } from './common.js'

const code = '0099482490133'
const pack = {
  name: 'Berry Crisp Pillows',
  brand: '365 by Whole Foods Market',
  photo: box,
  size: 32,
  unit: 'g',
  code,
  ingredients:
    'Organic rice flour, organic corn flour, organic strawberry purée (organic invert sugar syrup, organic glucose syrup, organic cane sugar, organic strawberry purée, citric acid, organic elderberry juice concentrate, natural flavor), organic cane sugar, organic oat flour, salt, vegetable concentrate (carrot purée concentrate, blueberry purée), natural flavors, organic blueberry powder (organic blueberry powder, organic corn maltodextrin), organic yogurt powder, citric acid, organic rosemary extract.',
  allergies: 'Contains milk ingredients. May contain tree nuts.',
  // Values on the photographed 32 g serving panel. Preserve the upper bound on fiber.
  rows: [
    ['Calories', 120, 'kcal', 'energy'],
    ['Sugars', 9, 'g', 'sugar'],
    ['Protein', 2, 'g', 'egg'],
    ['Carbohydrates', 27, 'g', 'grain'],
    ['Added sugars', 8, 'g', 'sugar'],
    ['Fiber', 1, 'g', 'grain', '<'],
    ['Total fat', 0.5, 'g', 'drop'],
    ['Saturated fat', 0, 'g', 'drop'],
    ['Trans fat', 0, 'g', 'drop'],
    ['Cholesterol', 0, 'mg'],
    ['Sodium', 50, 'mg', 'salt'],
    ['Vitamin D', 0, 'µg'],
    ['Calcium', 0, 'mg'],
    ['Iron', 0, 'mg'],
    ['Potassium', 0, 'mg'],
  ],
  label: true,
}
const fields =
  'product_name,product_name_en,generic_name,brands,nutriscore_grade,serving_quantity,serving_quantity_unit,serving_size,nutriments,nutrition_data_per,product_quantity_unit,ingredients_text_en,ingredients_text,additives_tags,additives_n,allergens_tags,traces_tags,image_front_small_url'
const names = {
  'energy-kcal': ['Calories', 'energy'],
  sugars: ['Sugars', 'sugar'],
  proteins: ['Protein', 'egg'],
  carbohydrates: ['Carbohydrates', 'grain'],
  'added-sugars': ['Added sugars', 'sugar'],
  fiber: ['Fiber', 'grain'],
  fat: ['Total fat', 'drop'],
  'saturated-fat': ['Saturated fat', 'drop'],
  'trans-fat': ['Trans fat', 'drop'],
  cholesterol: ['Cholesterol'],
  salt: ['Salt', 'salt'],
  sodium: ['Sodium', 'salt'],
  'energy-kj': ['Energy', 'energy'],
}
const formatName = (s) =>
  s
    .replace(/^\w/, (c) => c.toUpperCase())
    .replaceAll('-', ' ')
    .replace(/vitamin ([a-z])/, (_, v) => 'Vitamin ' + v.toUpperCase())
const allergyText = (tags) =>
  Array.isArray(tags) ? tags.map((s) => formatName(s.replace(/^\w+:/, ''))).join(', ') : ''
function fromOFF(p, code) {
  const n = p.nutriments || {}
  const items = Object.keys(n)
    .filter((k) => k.endsWith('_100g'))
    .map((k) => k.slice(0, -5))
  const rows = []
  for (const k of new Set([...Object.keys(names), ...items])) {
    const amount = n[k + '_100g']
    if (
      !Number.isFinite(amount) ||
      amount < 0 ||
      /^(nova-|nutrition-score|nutri-score|carbon-|glycemic-|fruits-|alcohol$|ph$|energy$|water-hardness)/.test(
        k,
      )
    )
      continue
    const [name, icon] = names[k] || [formatName(k)]
    let unit = n[k + '_unit'] || 'g'
    if (k.startsWith('energy-')) unit = k === 'energy-kcal' ? 'kcal' : 'kJ'
    if (k === 'sodium') unit = 'mg'
    if (!['g', 'mg', 'µg', 'mcg', 'kJ', 'kcal'].includes(unit)) continue
    // OFF stores masses normalized to grams, even when the package prints mg.
    const scale = unit === 'mg' ? 1000 : ['µg', 'mcg'].includes(unit) ? 1e6 : 1
    rows.push([
      name,
      amount * scale,
      unit,
      icon,
      ['<', '>', '~'].includes(n[k + '_modifier']) ? n[k + '_modifier'] : '',
    ])
  }
  if (!Number.isFinite(n['energy-kj_100g']) && Number.isFinite(n.energy_100g))
    rows.push(['Energy', n.energy_100g, 'kJ', 'energy'])
  const photo = /^https:\/\/images\.openfoodfacts\.org\//.test(p.image_front_small_url)
    ? p.image_front_small_url
    : ''
  const unit =
    /^(?:ml|cl|dl|l)$/i.test(p.product_quantity_unit) ||
    /^ml$/i.test(p.serving_quantity_unit) ||
    /\d\s*(?:ml|cl|dl|l)\b/i.test(p.serving_size)
      ? 'ml'
      : 'g'
  const grade = /^[a-e]$/i.test(p.nutriscore_grade) ? p.nutriscore_grade.toUpperCase() : ''
  const listed = allergyText(p.allergens_tags),
    traces = allergyText(p.traces_tags)
  return {
    name: p.product_name_en || p.product_name || p.generic_name || code,
    brand: p.brands || 'Open Food Facts',
    grade,
    code,
    photo,
    size: !p.serving_quantity_unit || p.serving_quantity_unit === unit ? Number(p.serving_quantity) || 0 : 0,
    unit,
    rows,
    allergies: [listed ? 'Listed allergens · ' + listed : '', traces ? 'May contain · ' + traces : '']
      .filter(Boolean)
      .join('. '),
    additives: p.additives_tags,
    count: p.additives_n,
    ingredients: p.ingredients_text_en?.trim() || p.ingredients_text,
  }
}
const cache = new Map()
export async function lookup(raw, signal) {
  const id = raw.length === 12 ? '0' + raw : raw
  if (id === code) return pack
  if (cache.has(id)) return cache.get(id)
  const res = await fetch(
    'https://world.openfoodfacts.org/api/v2/product/' + id + '.json?fields=' + fields,
    { signal, referrerPolicy: 'no-referrer' },
  )
  if (res.status === 404) return null
  if (!res.ok) throw Error('Could not reach Open Food Facts')
  const j = await res.json()
  if (!j.status || !j.product) return null
  const product = fromOFF(j.product, id)
  cache.set(id, product)
  return product
}
const safe = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
function amount(x) {
  if (!x) return '0'
  if (x < 0.1) return Number(x.toPrecision(2)).toString()
  return Number(x.toFixed(2)).toString()
}
const external = (href, name) =>
  '<a target="_blank" rel="noopener noreferrer" href="' + href + '">' + name + '</a>'
export const credits =
  external('https://registry.opendata.aws/amazon-berkeley-objects/', 'Amazon.com · ABO') +
  ' photos, ' +
  external('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0') +
  ', cropped and animated in 3D.'
export function productHTML(p) {
  const ref = external('https://world.openfoodfacts.org/product/' + p.code, 'Open Food Facts')
  const grade = p.grade ? '<span class="grade grade' + p.grade + '">Nutri-Score ' + p.grade + '</span>' : ''
  const nutrition = p.rows.length
    ? '<div class=servings><h3>Nutrition</h3><div class=basis>' +
      (p.size > 0 && p.size !== 100
        ? '<button data-basis="' + p.size + '">' + p.size + ' ' + p.unit + '</button>'
        : '') +
      '<button data-basis=100>100 ' +
      p.unit +
      '</button></div></div><div class=highlights></div>' +
      additivesHTML(p) +
      '<div class=grams></div>'
    : '<p>No nutrition values listed for this product.</p>' + additivesHTML(p)
  return (
    '<div class=identity>' +
    (p.photo ? '<img alt="" referrerpolicy=no-referrer src="' + safe(p.photo) + '">' : '') +
    '<div><h2>' +
    safe(p.name) +
    '</h2><small>' +
    safe(p.brand) +
    '</small>' +
    grade +
    '</div></div>' +
    nutrition +
    (p.ingredients || p.allergies
      ? '<section class=details><h3>Ingredients & allergens</h3>' +
        (p.allergies ? '<p>' + safe(p.allergies) + '</p>' : '') +
        (p.ingredients ? '<p>' + safe(p.ingredients) + '</p>' : '') +
        '</section>'
      : '') +
    '<footer>' +
    (p.label
      ? 'Demo · ¾ cup per serving (32 g). Values from the photographed label, scaled for 100 g. ' +
        credits +
        '<br>'
      : 'Check the package for current information.<br>') +
    ref +
    ' · ' +
    p.code +
    '</footer>'
  )
}
// Compare the label's total sugars per 100 g/ml before scaling or rounding.
// The photographed cereal is stored per serving. OFF amounts are per 100.
function sugarIsLow(p, amount, unit, qualifier) {
  if (qualifier && qualifier !== '<') return false
  const grams = { g: 1, mg: 1e-3, µg: 1e-6, mcg: 1e-6 }[unit]
  if (!grams) return false
  const per100 = amount * grams * (p.label ? 100 / p.size : 1)
  return per100 <= (p.unit === 'ml' ? 2.5 : 5)
}
// Keep the same reading order when a package only lists a few nutrients.
const categories = [
  [
    'Carbs & fiber',
    'grain',
    /^(carbohydrates|added sugars|fiber|dietary fiber|soluble fiber|insoluble fiber|starch|polyols|fructose|sucrose|glucose|lactose|maltose|galactose|maltodextrins)$/i,
  ],
  [
    'Fats & cholesterol',
    'drop',
    /fat$|^cholesterol$|^omega |^fatty acids?$|^sterols$|^(oleic|linoleic|linolenic|palmitic|stearic) acid$/i,
  ],
  [
    'Vitamins & minerals',
    'salt',
    /^(vitamin |salt$|sodium$|calcium$|iron$|potassium$|magnesium$|phosphorus$|chloride$|copper$|zinc$|selenium$|iodine$|manganese$|fluoride$|chromium$|molybdenum$|niacin$|biotin$|folate$|folic acid$|pantothenic acid$|riboflavin$|thiamin)/i,
  ],
  ['Other nutrients', null, /.*/],
]
function groupIndex(name) {
  return categories.findIndex(([, , test]) => test.test(name))
}
export function serve(el, p, refresh) {
  bindAdditives(el)
  const buttons = el.querySelectorAll('[data-basis]')
  if (!buttons.length) return
  if (buttons.length === 1) buttons[0].disabled = true
  function change(btn, first) {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
    const scale = Number(btn.dataset.basis) / (p.label ? p.size : 100)
    const hi = el.querySelector('.highlights'),
      others = el.querySelector('.grams')
    const cards = [],
      groups = categories.map(() => [])
    for (const [name, val, unit, icon, qualifier] of p.rows) {
      const value = (qualifier ? safe(qualifier) : '') + amount(val * scale) + '<small> ' + unit + '</small>'
      if (['Calories', 'Sugars', 'Protein'].includes(name) && val * scale < 10000) {
        const low = name === 'Sugars' && sugarIsLow(p, val, unit, qualifier)
        const kind = name === 'Calories' ? 'calories' : low ? 'lowSugar' : ''
        const hint = low ? ' title="Low in sugars" aria-label="Low in sugars"' : ''
        cards.push(
          '<div class="stat ' +
            kind +
            '">' +
            mark(icon) +
            '<span' +
            hint +
            '>' +
            name +
            '</span><output>' +
            value +
            '</output></div>',
        )
      } else {
        groups[groupIndex(name)].push(
          '<div class=nutRow><span>' + safe(name) + '</span><output>' + value + '</output></div>',
        )
      }
    }
    hi.innerHTML = cards.join('')
    others.innerHTML = groups
      .map((rows, i) => {
        if (!rows.length) return ''
        const [heading, symbol] = categories[i]
        return (
          '<section class=nutGroup><h3>' +
          (symbol ? mark(symbol) : '') +
          heading +
          '</h3>' +
          rows.join('') +
          '</section>'
        )
      })
      .join('')
    refresh()
    if (!reduced.matches) {
      el.querySelectorAll(first ? '.stat,.labelCheck,.nutGroup' : '.stat output,.nutRow output').forEach(
        (node, i) => {
          if (i > 9 && first) return
          node.animate(
            first
              ? [
                  { transform: 'translateY(28px) scale(.88,1.08)', opacity: 0 },
                  { offset: 0.49, transform: 'translateY(-5px) scale(1.03,.95)', opacity: 1 },
                  { offset: 0.76, transform: 'translateY(2px) scale(.99,1.018)' },
                  { transform: 'none' },
                ]
              : [
                  { transform: 'translateY(5px)', opacity: 0.1 },
                  { transform: 'none', opacity: 1 },
                ],
            {
              duration: first ? 445 : 210,
              delay: first ? 102 + i * 36 : 0,
              fill: 'backwards',
              easing: 'cubic-bezier(.24,.71,.37,1)',
            },
          )
        },
      )
    }
  }
  buttons.forEach(
    (btn) =>
      (btn.onclick = () => {
        if (btn.getAttribute('aria-pressed') !== 'true') {
          buzz(5)
          change(btn, false)
        }
      }),
  )
  change(buttons[0], true)
}
