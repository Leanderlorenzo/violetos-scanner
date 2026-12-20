import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'

// Inline the worker and its WebAssembly binary so the sample works over file://.
async function bundle(entry, define = {}) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    minify: true,
    target: ['safari16', 'chrome110'],
    loader: { '.woff2': 'dataurl', '.wasm': 'binary', '.jpg': 'dataurl', '.mp4': 'dataurl' },
    define,
  })
  return result.outputFiles[0].text
}
const css = await bundle('src/style.css')
const reader = await bundle('src/barcode.js')
const js = await bundle('src/main.js', { VIOLET_DECODER: JSON.stringify(reader) })
const credits = ['inter-license.txt', 'ZXING-WASM-LICENSE.txt', 'ZXING-CPP-LICENSE.txt', 'CREDITS.txt']
  .map((f) => readFileSync('src/' + f, 'utf8'))
  .join('\n')
  .replaceAll('--', '–')
writeFileSync(
  'index.html',
  [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    '<title>Scanner · Violet</title><link rel="icon" href="data:,"><style>',
    css,
    '</style></head><body><main id="app"></main><dialog id="sheet"></dialog>',
    '<script>',
    js.replace(/<\/script/gi, '<\\/script'),
    '</script><!--\n',
    credits,
    '--></body></html>\n',
  ].join(''),
)
