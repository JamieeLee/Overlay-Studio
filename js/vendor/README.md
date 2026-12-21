# Pinned upstream editor code

- **ag-psd 34.2.8** from the npm package `ag-psd@34.2.8`: exact byte-for-byte `dist/bundle.js` (SHA-256 `c9faa0df30ee75fad48054bbf494db9ce495a965caa396429c0bcd88434abaac`). Maintained PSD reader/writer: https://github.com/Agamnentzar/ag-psd. We use only read APIs. The bundle is distributed offline in Studio; it is not part of published overlays. Keep the upstream MIT and incorporated Apache-2.0, base64-js, Pako, buffer and ieee754 notices beside it. Original sources are available in the upstream repository and the pinned npm package. No upstream artwork or sample files are included.
- **Fabric.js 7.2.0**, https://github.com/fabricjs/fabric.js/tree/v7.2.0, MIT. `js/editor-tools.js` adapts the midpoint quadratic smoothing in `src/util/path/index.ts` (`getSmoothPathFromPoints`) and the dot behavior in `src/brushes/PencilBrush.ts`, converting the resulting curve into Studio's existing cubic model. The full Fabric canvas library is not shipped.

- **bezier-easing 2.1.0** from npm package `bezier-easing@2.1.0`, exact `dist/bezier-easing.js` (SHA-256 `abfb33395d9ec3b49f9f7ee4eff66ac56b957e1cb284b8f3c6a076dfa0fd3bbb`), MIT, https://github.com/gre/bezier-easing. Used only for numeric editor pose sampling; the published renderer uses native CSS/Web Animations easing. The original MIT license is retained beside the bundle.

Review these upstream versions and licenses before upgrading; run the original pixel fixture, descriptor and actual UI journey tests. Do not modify the pinned bundle.
