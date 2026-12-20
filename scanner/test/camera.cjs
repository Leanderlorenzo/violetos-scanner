// Feed a real barcode to the decoder through a camera-like MediaStream.
// No camera hardware or file-picker path is used by these tests.
exports.camera = async (page, image) => {
  const url = image
    ? 'data:image/png;base64,' + Buffer.from(await image.arrayBuffer()).toString('base64')
    : null
  await page.evaluate(async (url) => {
    const img = new Image()
    if (url) {
      img.src = url
      await img.decode()
    }
    const canvas = document.createElement('canvas')
    canvas.width = 1000
    canvas.height = 1800
    const ctx = canvas.getContext('2d')
    const paint = () => {
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, 1000, 1800)
      if (url) ctx.drawImage(img, 120, 740, 760, 320)
    }
    paint()
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async (constraints) => {
        if (constraints.audio !== false) throw Error('Unexpected microphone access')
        const stream = (window.feed = canvas.captureStream(24))
        const timer = setInterval(() => {
          if (stream.getTracks()[0].readyState === 'ended') clearInterval(timer)
          else paint()
        }, 40)
        return stream
      },
    })
  }, url)
  await page.locator('[data-mode=camera]').tap()
}
