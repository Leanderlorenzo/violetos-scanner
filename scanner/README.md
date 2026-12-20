# Violet Scanner

[Try Scanner](https://violet-phone-studio.leanderlorenzo.chatgpt.site/scanner/) or download [index.html](index.html) and open it in a browser. The included cereal demo works offline. The video shows a photographed carton turning toward the viewer. Scanner reads its printed UPC from the video frames.

## Using the camera

Tap **Camera** and allow access. Center the barcode in the sketched corners. Tap **Camera** again to stop. Scanner releases the camera when it reads a code or when the page goes into the background. For live camera access use HTTPS or localhost.

Drag the handle to expand the result. Switch between one serving and 100 g or 100 ml when a serving is available. Open **Additives & flavors** to see what the ingredients list says. Below it, the sheet groups carbohydrates and fiber, fats and cholesterol, and vitamins and minerals. Other nutrients appear when the label lists them. Empty groups stay hidden. Community product records can be incomplete. Check the packaging for allergens and current ingredients.

Video frames stay on your device. The browser decodes EAN-8, EAN-13, UPC-A and UPC-E locally. For products other than the sample it looks up the barcode through Open Food Facts and may fetch a product image. The grid opens Violet’s public app collection.

## Robot hand on the Violet website

After the cereal scan, have the robot point once to **Camera**. Keep the fingertip on the left shoulder of the pill so the icon and label stay visible. Let the pill compress as the finger lands and rebound as it lifts. Camera access starts only on a real button activation.

The [live phone](https://violet-phone-studio.leanderlorenzo.chatgpt.site/?demo=scanner#apps) shows the gesture. The phone supplies the hand. To integrate [the app](index.html) on a website with the Violet hand renderer, serve it in a same-origin iframe and route the following messages to the existing hand controller.

- Accept messages only when `event.origin === location.origin` and `event.source === scannerFrame.contentWindow` for the active Scanner frame.
- [Scanner](src/scanner.js) sends `violet:contact` with `phase`, `x`, `y` and `duration`. On `down`, move the fingertip to the supplied position on the 360 × 800 phone display. The duration is 420 ms. The target comes from the button bounds, 9% from the left and halfway down.
- On `up`, release the pose and return the hand to rest. Clear any outstanding pose when the iframe closes. Route these messages only to the animation controller. Never dispatch a click or request media access from a gesture message.
- The app waits 1.05 seconds after the demo result, then sends the pose. It handles button motion and timing internally. User input cancels the hint. Reduced motion and standalone windows skip it. No second website timer is needed.

Run `node test/guide.cjs` to check the gesture, interruption and reduced motion in an embedded browser test.

## Building and testing

Run these commands in the scanner directory with Node 22 and npm.

```sh
npm ci
npm run build
npm test
```

The build embeds the decoder, fonts and demo media in one HTML file. The tests use an installed Chrome browser, generated barcode frames and a video stream. No physical camera or account is needed. To run the demo and controls test in WebKit, install Playwright WebKit and run `KIT=1 node test/scanner.cjs`.

- [scanner.js](src/scanner.js) manages camera lifetime, barcode lock, gestures and motion.
- [barcode.js](src/barcode.js) runs the decoder in a worker.
- [foods.js](src/foods.js) and [additives.js](src/additives.js) render serving sizes, nutrient values and label details.
- [marks.js](src/marks.js) and [sight.js](src/sight.js) draw the pen marks and moving viewfinder.

## Sources

The demo uses Amazon.com photographs of item B08222JNGD from [Amazon Berkeley Objects](https://registry.opendata.aws/amazon-berkeley-objects/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The images were cropped and applied to a 3D carton for the video. See [source photos](src/photos.json) and the [32 g serving label](https://amazon-berkeley-objects.s3.amazonaws.com/images/original/3f/3f27eb5f.jpg).

[Open Food Facts](https://world.openfoodfacts.org/data) supplies community product records and the additive taxonomy under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Product images use CC BY-SA. See [credits](src/CREDITS.txt), [Inter](src/inter-license.txt), [ZXing-WASM](src/ZXING-WASM-LICENSE.txt) and [ZXing-C++](src/ZXING-CPP-LICENSE.txt) for third-party notices.
