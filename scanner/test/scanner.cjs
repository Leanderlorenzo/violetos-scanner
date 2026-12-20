const { camera } = require('./camera.cjs')
const { launch, view } = require('./show.cjs')
const { prepareZXingModule, writeBarcode } = require('zxing-wasm/writer')
const fs = require('fs'),
  assert = require('node:assert/strict')
prepareZXingModule({
  overrides: { wasmBinary: fs.readFileSync(require.resolve('zxing-wasm/writer/zxing_writer.wasm')) },
})
;(async () => {
  const b = await launch(!!process.env.KIT)
  try {
    const p = await view(b, 'scanner', 390, 844)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(12000)
    const result = () => p.locator('.identity h2').waitFor()
    await result()
    assert.equal(await p.locator('.identity h2').textContent(), 'Berry Crisp Pillows')
    await p.waitForTimeout(910)
    assert.equal(await p.locator('.stat output').first().textContent(), '120 kcal')
    assert.equal(await p.locator('.nutRow').count(), 12)
    const sections = () =>
      p
        .locator('.nutGroup')
        .evaluateAll((groups) =>
          groups.map((g) => [
            g.querySelector('h3').textContent,
            ...Array.from(g.querySelectorAll('.nutRow span'), (n) => n.textContent),
          ]),
        )
    const rows = await sections()
    assert.deepEqual(rows, [
      ['Carbs & fiber', 'Carbohydrates', 'Added sugars', 'Fiber'],
      ['Fats & cholesterol', 'Total fat', 'Saturated fat', 'Trans fat', 'Cholesterol'],
      ['Vitamins & minerals', 'Sodium', 'Vitamin D', 'Calcium', 'Iron', 'Potassium'],
    ])
    await p.locator('[data-basis="100"]').tap()
    assert.deepEqual(await sections(), rows)
    assert.equal(await p.locator('.stat output').first().textContent(), '375 kcal')
    assert.match(await p.locator('.grams').textContent(), /Fiber<3.13 g/)
    await p.locator('.handle').tap()
    await p.waitForTimeout(800)
    assert.equal(await p.locator('.handle').getAttribute('aria-label'), 'Collapse nutrition')
    await p.locator('.nutrition').evaluate((e) => (e.scrollTop = e.scrollHeight))
    await p.waitForTimeout(270)
    await p.screenshot({ path: 'allergens.png' })
    await p.locator('.dismiss').tap()
    await p.locator('.scanMsg button').waitFor()
    const icon = p.locator('.scanBar .scribble')
    assert.equal(await p.locator('.scanBar button').count(), 1)
    assert.equal(await p.locator('input[type=file]').count(), 0)
    assert.equal(await p.locator('.scanBar').innerText(), 'Camera')
    await p.locator('.scanMsg button').tap()
    await result()
    console.log('Demo, serving math, drag handle, camera-only controls and replay passed')
    if (!process.env.KIT) {
      await camera(p)
      await p.waitForTimeout(230)
      assert.equal(await p.locator('.identity').count(), 0)
      const motion = await icon.evaluate((el) =>
        el.getAnimations().map((a) => a.effect.getKeyframes().map((k) => k.transform)),
      )
      assert.ok(motion.some((m) => m.length >= 7))
      await p.locator('[data-mode=camera]').tap()
      await p.waitForTimeout(650)
      assert.equal(await p.evaluate(() => window.feed.getVideoTracks()[0].readyState), 'ended')
      assert.equal(await p.locator('[data-mode=camera]').getAttribute('aria-pressed'), 'false')
      await p.route('https://world.openfoodfacts.org/**', (route) =>
        route.fulfill({
          json: { status: 1, product: { product_name: 'Test spread', nutriments: { sugars_100g: 25 } } },
          headers: { 'access-control-allow-origin': '*' },
        }),
      )
      const symbol = await writeBarcode('3017620422003', { format: 'EAN13', scale: 5 })
      await camera(p, symbol.image)
      await result()
      assert.equal(await p.locator('.identity h2').textContent(), 'Test spread')
      console.log('Stopped a blank camera stream and decoded another product')
      // Replay a known clip through a MediaStream with no physical camera access.
      await p.evaluate(
        async (src) => {
          const vid = document.createElement('video')
          vid.src = src
          vid.muted = true
          vid.playsInline = true
          Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
            value: async () => {
              await vid.play()
              window.feed = vid.captureStream()
              return window.feed
            },
          })
        },
        'data:video/mp4;base64,' + fs.readFileSync('src/cereal.mp4').toString('base64'),
      )
      await p.locator('[data-mode=camera]').tap()
      await result()
      assert.equal(await p.locator('.identity h2').textContent(), 'Berry Crisp Pillows')
      assert.equal(await p.evaluate(() => window.feed.getVideoTracks()[0].readyState), 'ended')
      console.log('Camera MediaStream decoded, track stopped after lock')
    }
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.reload()
    await p.locator('.scanMsg button').tap()
    await result()
    assert.deepEqual(errors, [])
    assert.equal(await icon.evaluate((el) => el.getAnimations().length), 0)
    console.log('Reduced motion passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
