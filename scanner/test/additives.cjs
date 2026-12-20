const { camera } = require('./camera.cjs')
const { launch, view } = require('./show.cjs'),
  assert = require('node:assert/strict')
const { prepareZXingModule, writeBarcode } = require('zxing-wasm/writer'),
  fs = require('fs')
prepareZXingModule({
  overrides: { wasmBinary: fs.readFileSync(require.resolve('zxing-wasm/writer/zxing_writer.wasm')) },
})
;(async () => {
  const b = await launch(!!process.env.KIT)
  try {
    const p = await view(b, 'scanner', 360, 800)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(14500)
    const summary = p.locator('.checkSummary'),
      details = p.locator('#labelDetails')
    const tap = async () => {
      await summary.tap()
      await p.waitForTimeout(435)
    }
    const colors = () =>
      p.locator('.stat').evaluateAll((cards) => cards.map((el) => getComputedStyle(el).backgroundColor))
    const neutral = 'rgb(239, 239, 239)',
      low = 'rgb(199, 231, 204)',
      yellow = 'rgb(255, 199, 74)'
    await summary.waitFor()
    await p.waitForTimeout(750)
    assert.deepEqual(await colors(), [yellow, neutral, neutral])
    assert.equal(
      await p.locator('.checkIcon').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgba(0, 0, 0, 0)',
    )
    assert.match(await summary.innerText(), /No artificial colors or flavors listed/)
    await tap()
    assert.match(await details.innerText(), /Citric acid/)
    assert.match(await details.innerText(), /Natural flavors/)
    assert.match(await details.innerText(), /Rosemary extract/)
    await p.screenshot({ path: 'food-open.png' })
    await tap()
    assert.equal(await details.isVisible(), false)
    const response = {}
    await p.route('https://world.openfoodfacts.org/**', (route) =>
      route.fulfill({
        json: { status: 1, product: response },
        headers: { 'access-control-allow-origin': '*' },
      }),
    )
    let i = 0
    async function check(info, expect, expanded) {
      ++i
      const picture = await writeBarcode('4056781234' + String(i).padStart(2, '0'), {
        format: 'EAN13',
        scale: 5,
      })
      Object.assign(
        response,
        {
          product_quantity_unit: 'g',
          serving_quantity: undefined,
          ingredients_text_en: '',
          additives_n: undefined,
          additives_tags: undefined,
          product_name: 'Sample ' + i,
          nutriments: { 'energy-kcal_100g': 150, sugars_100g: 3, proteins_100g: 2 },
        },
        info,
      )
      await camera(p, picture.image)
      await p.getByText(response.product_name, { exact: true }).waitFor()
      await p.waitForTimeout(700)
      console.log(i, await summary.innerText())
      assert.match(await summary.innerText(), expect)
      if (expanded) {
        await tap()
        assert.match(await details.innerText(), expanded)
        await p.screenshot({ path: 'food-check' + i + '.png' })
      }
    }
    await check({}, /information incomplete/)
    await check(
      { ingredients_text_en: 'Oats, salt', additives_n: 0, additives_tags: [] },
      /No additives listed/,
    )
    await check(
      { ingredients_text_en: 'Sugar, Red No. 40, E129', additives_n: 1, additives_tags: ['en:e129'] },
      /Allura red/,
      /attention in children/,
    )
    assert.equal(await p.locator('.additive').count(), 1)
    await check(
      { ingredients_text_en: 'Sugar, artificial flavor, Blue 1', additives_tags: ['en:e133'] },
      /Artificial colors and flavors/,
      /Brilliant blue/,
    )
    await check({ ingredients_text_en: 'Water, aspartame' }, /Aspartame/, /phenylketonuria/)
    await check(
      { ingredients_text_en: 'No artificial flavors. Salt.', additives_n: 0 },
      /No additives listed/,
    )
    await check(
      { ingredients_text_en: 'Chocolate', additives_tags: ['en:e322i', 'en:e330'] },
      /Lecithin/,
      /Citric acid/,
    )
    await check({ additives_n: 0 }, /information incomplete/)
    await check({ ingredients_text_en: 'Wheat, E 330, E330' }, /Citric acid/)
    await check({ ingredients_text_en: 'Water, sucralose' }, /Artificial sweeteners listed/, /Sucralose/)
    await check({ ingredients_text_en: 'Blue No. 1, water' }, /Artificial colors listed/, /Brilliant blue/)
    await check(
      { ingredients_text_en: 'Salt of aspartame-acesulfame (E962)' },
      /Salt of aspartame/,
      /phenylketonuria/,
    )
    assert.equal(await p.locator('.additive').count(), 1)
    for (const [value, unit, qualifier, expected] of [
      [5, 'g', '', low],
      [5.01, 'g', '', neutral],
      [2.5, 'ml', '', low],
      [2.51, 'ml', '', neutral],
      [1, 'g', '>', neutral],
      [0, 'ml', '', low],
    ]) {
      await check(
        {
          product_quantity_unit: unit,
          serving_quantity: 25,
          nutriments: {
            'energy-kcal_100g': 150,
            sugars_100g: value,
            sugars_modifier: qualifier,
            proteins_100g: 2,
          },
        },
        /information incomplete/,
      )
      assert.deepEqual(await colors(), [yellow, expected, neutral])
      await p.locator('[data-basis="100"]').tap()
      assert.deepEqual(await colors(), [yellow, expected, neutral])
      if (value === 5) {
        await p.waitForTimeout(300)
        await p.screenshot({ path: 'low-sugar.png' })
      }
    }
    await check({ nutriments: { proteins_100g: 8 } }, /information incomplete/)
    assert.deepEqual(await colors(), [neutral])
    assert.deepEqual(errors, [])
    console.log('Ingredient tests passed')
  } finally {
    await b.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
