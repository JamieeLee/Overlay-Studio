# Twitch Overlay

A local-first overlay creation and editing suite for Twitch streamers and OBS. Built on the existing [Twitch Ad Overlay](https://github.com/JamieeLee/Twitch-Ad-Overlay) desktop editor, with a separate installation identity and repository.

**Development preview — no installer or release is published yet.**

## Workspaces

- **Overlays:** create a blank, starting-soon, BRB, ending or lower-third HTML overlay; edit HTML, CSS and JavaScript directly; preview the static result; import existing HTML; export a new local browser-source file.
- **Ad setup:** connect Twitch, import or create an ad marquee, and link OBS.
- **Ad design:** use the inherited ad marquee editor, effects, materials, preview and OBS tests. Existing marquee HTML and pairing formats are preserved.

The general editor exports a new file rather than overwriting existing HTML. Its isolated preview does not execute scripts, navigate or load external assets; exported HTML keeps its original source, including scripts. Only use trusted overlays in OBS and preserve any relative assets beside the exported file. The visual drag-and-drop editor, scene collections and interactive widgets are future work.

## Development

Requires Node.js and Python. Run from the repository root:

```sh
npm install
python tools/build.py
npm test
npm start
```

The original ad-overlay repository remains independent. This suite uses its own application ID, data profile and update endpoints. Existing OBS sources are not changed automatically. Release/PTR/nightly packaging workflows have intentionally not been enabled for this initial development branch.

MIT license. Created by Jamie Linux.
