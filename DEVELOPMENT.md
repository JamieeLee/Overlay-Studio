# Development

Overlay Studio is a Windows x64 Electron application. It uses its own application ID, application-data directory and update feeds.

## Branches

- `nightly`: active development and automatic Windows installer artifact builds.
- `dev`: approved consolidated changes; opt-in PTR packaging and publication via approved manual dispatch or an explicitly approved promotion commit containing `[publish ptr]`.
- `main`: stable releases; release workflow runs on VERSION changes or manual dispatch.

Do not merge, publish releases or change release tags without maintainer approval. Nightly builds do not publish releases.

## Build and test

Requirements: Node.js 24, Python 3.12, Windows for NSIS packaging.

```sh
npm install
python tools/build.py
npm test
python tests/nightly-notes.py
npm start
npm run dist
```

The EXE installer is generated under `dist/`. The GitHub Actions workflows build installers and integrity manifests for their respective channels.

## Configuration isolation

Application ID: `io.github.jamieelee.twitchoverlay`.

On Windows, Electron userData and sessionData explicitly use `%APPDATA%\\Twitch Overlay` before initialization. Default marquee storage uses Documents / Twitch Overlay. The visible product name is Overlay Studio; the existing executable name, installer artifact names, application ID and storage paths are intentionally retained for in-place upgrades. The update feed uses the current `JamieeLee/Overlay-Studio` repository. The standalone Ad Overlay Studio profile is not read or migrated automatically. Imported marquee copies use exclusive file creation; linking original HTML requires explicit confirmation.

Preserve the existing marquee runtime format and OBS file-path compatibility. Keep arbitrary HTML isolated in the static preview. Test close, update, graphics restart, import, save and discard behavior before promotion.

## Verification

Run source regeneration, all regression tests, syntax checks and Windows packaging for the exact candidate commit. Test native install, update, uninstall and side-by-side operation with the standalone editor before stable promotion.
