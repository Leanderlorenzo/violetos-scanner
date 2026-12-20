# Scanner for VioletOS

Use Camera to read a retail barcode, enter its digits by hand or try the included cereal sample offline. The app checks EAN-13, UPC-A and EAN-8 check digits. It requests camera access for live scanning and sends only the product code to Open Food Facts for online searches. Check packaging for the definitive ingredients and allergens. Product data from [Open Food Facts](https://world.openfoodfacts.org/) under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

## Install

Find **Scanner** in the VioletOS Store or [download scanner-aarch64.elf](https://github.com/Leanderlorenzo/violetos-scanner/releases/latest/download/scanner-aarch64.elf) for an AArch64 device. The package ID is `scanner`. Keep the binary intact so the installer can read its capabilities.

## Build

Install Violet Agent on macOS. If needed, set `VIOLET_AGENT_APP` to its .app path. Run the following command from this repository.

```sh
python3 build.py
```

The result is `dist/scanner-aarch64.elf`. No browser or web server is required.

The native adaptation uses the VioletOS SDK and local device storage. It has a smaller feature set than the browser version. See the [original project](https://github.com/Leanderlorenzo/Violet-Games-Leander-Lorenzo/tree/7fd046398623c7f090586a19f7a64ec59065c679/scanner) for the source this edition is based on.
