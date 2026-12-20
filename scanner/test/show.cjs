const { chromium, webkit } = require('playwright'),
  path = require('path'),
  { pathToFileURL } = require('url')
const url = pathToFileURL(path.resolve('index.html')).href
async function launch(kit = false) {
  const browser = await (kit ? webkit : chromium).launch(
    kit
      ? {}
      : {
          channel: 'chrome',
          args: ['--enable-unsafe-swiftshader', '--no-first-run', '--disable-background-timer-throttling'],
        },
  )
  return browser
}
async function view(browser, app = 'scanner', width = 410, height = 860, dpr = 1) {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: true })
  p.on('pageerror', (e) => console.error('ERROR', e))
  p.on('console', (m) => {
    if (m.type() !== 'debug') console.log(m.text().slice(0, 650))
  })
  await p.goto(url)
  await p.evaluate(() => document.fonts.ready)
  return p
}
module.exports = { launch, view }
