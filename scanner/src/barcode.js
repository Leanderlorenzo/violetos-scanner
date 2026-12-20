import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import wasmBinary from 'zxing-wasm/reader/zxing_reader.wasm'
prepareZXingModule({ overrides: { wasmBinary } })
self.onmessage = async ({ data }) => {
  try {
    const found = await readBarcodes(data, {
      formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'],
      tryHarder: true,
      tryInvert: false,
      minLineCount: 3,
      maxNumberOfSymbols: 3,
    })
    self.postMessage(
      found
        .filter((r) => r.isValid && /^(?:\d{8}|\d{12,13})$/.test(r.text))
        .map(({ text, position }) => ({ text, position })),
    )
  } catch {
    self.postMessage(null)
  }
}
