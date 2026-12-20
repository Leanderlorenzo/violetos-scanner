const { launch } = require('./show.cjs')
const assert = require('node:assert/strict')
const path = require('node:path')
;(async () => {
  const browser = await launch(!!process.env.KIT)
  try {
    for (const mode of ['point', 'interrupt', 'reduced']) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
      })
      page.setDefaultTimeout(14000)
      await page.addInitScript(() => {
        window.requests = 0
        window.motion = []
        Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
          value: async () => {
            window.requests++
            throw new Error('Unexpected camera request')
          },
        })
        addEventListener('message', (e) => {
          if (e.origin === location.origin && e.data?.type === 'violet:contact') window.motion.push(e.data)
        })
      })
      await page.route('https://violet.test/**', (route) => {
        if (route.request().url().endsWith('/scanner/'))
          return route.fulfill({ path: path.resolve('index.html'), contentType: 'text/html' })
        return route.fulfill({
          contentType: 'text/html',
          body: '<iframe width="360" height="800" src="/scanner/"></iframe>',
        })
      })
      await page.goto('https://violet.test/')
      const f = page.frames().find((frame) => frame.url().endsWith('/scanner/'))
      if (mode === 'reduced') await f.locator('.scanMsg button').tap()
      await f.locator('.nutGroup').first().waitFor()
      // Tap the barcode while the sheet is still moving. An action on a
      // moving row would wait for Playwright's element stability checks.
      if (mode === 'interrupt') {
        const lens = await f.locator('.lens').boundingBox()
        await page.touchscreen.tap(lens.x + lens.width / 2, lens.y + 28)
      }
      await page.waitForTimeout(2150)
      const events = await page.evaluate(() => window.motion)
      assert.deepEqual(
        events.map((e) => e.phase),
        mode === 'point' ? ['down', 'up'] : [],
      )
      if (mode === 'point') {
        const rect = await f.locator('.scanBar button').evaluate((el) => el.getBoundingClientRect().toJSON())
        for (const e of events) {
          assert.ok(e.x >= rect.left && e.x < rect.left + rect.width * 0.2)
          assert.ok(Math.abs(e.y - rect.y - rect.height / 2) < 2)
        }
      }
      assert.equal(await f.evaluate(() => window.requests), 0)
      console.log(mode, 'passed')
      await page.close()
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
