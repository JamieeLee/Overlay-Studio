# Editor foundation decision — Issue #5

## Verified baseline and selection
Nightly 78 tree `f8f94a56e269e785de2449ae67711dc295b346c0`, commit `693e0929397343b344712e393891a2b55f90eb95`. This is a stabilization program, not a claim of parity with decades-old editors.

| Candidate/source inspected | Real behavior and integration proof | Decision |
| --- | --- | --- |
| GIMP (source app/tools/gimppainttool.c, gimptoolcontrol.c; https://github.com/GNOME/gimp; installed 3.0.4) | Paint tool's press/release/motion separate from tool controller; docked tool options rather than layer selection changes. GPL desktop C/GTK/GEGL, not browser document engine. | Apply the interaction contract; do not copy GPL code into MIT project. |
| Inkscape (installed 1.4, project https://inkscape.org; reference for selector, freehand, path and layer workspace) | Native SVG editor fundamentally distinct from self-contained HTML/alerts. | Use as a workflow benchmark, not a whole desktop fork. Source-level path/selection audit still to do. |
| SVG-Edit 7.5.0, `@svgedit/svgcanvas`, core/event.js, core/path-actions.js, core/selection.js, core/history.js; https://github.com/SVG-Edit/svgedit | Mature SVG canvas/selection/history, and configurable `selectNew` after freehand. Its document and undo are SVG-DOM-specific. A full replacement would require translating HTML text layout, CSS materials, video, timers, marquee and scene references in both directions. | Do not replace our canonical document with two competing histories. Evaluate SVG-only operations selectively. |
| Fabric.js 7.2.0, src/brushes/PencilBrush.ts and src/util/path/index.ts | Drawing mode independent of each stroke, immediate dot capture, midpoint quadratic curves, separate object insertion. Full canvas model would need second renderer or expensive reverse mapping of HTML effects. | Adopt the inspected stroke geometry and tool contract now, preserving canonical model and runtime. MIT notice included. |
| ag-psd 34.2.8, src/psdReader.ts, src/psd.ts | Pinned real decoder parsed the private maintainer-supplied file's four layers, including text descriptors/effects; both pixel and merged modes worked. Existing parser rejected ordinary layer-style blocks. | Replace hand-written decoder with maintained library. Keep bounded adapter; unsupported live semantics explicitly described. |
| Penpot, Krita and Blender | Broader workspace and motion interaction references, not yet source/integration-proven for this application. | Next focused review; do not assert adoption or complete feature parity. |

The core constraint is that normal exported HTML operates in OBS without Studio. Keep one canonical model, one renderer and one history. Replace well-defined subsystems with proven maintained implementations when they can be isolated (format decoding, curve geometry, future animation tools). A full fork would discard substantial streaming-specific work and require license, storage, packaging and runtime decisions; do not silently commit to a license-changing migration. The PSD decoder is an actual vendored upstream implementation, not a mock.

## First complete regression journeys
- Draw repeatedly across existing artwork, dots, Esc/pointer cancellation, explicit selection, color/width, undo/redo and saved HTML. Persistent tool state is not a provisional edit. Test both visual workspaces. 100-layer and path-size limits remain; pressure/brush raster functionality is not expanded here.
- Import a classic 8-bit RGB PSD preserving layer pixels and metadata within supported budgets; show incompatible features, offer the saved composite, cancel or report corruption without replacing the draft. Separate layers can be transformed; Photoshop's text and effects are not recreated. The private real PSD is never included in repository artifacts.
- Quality gate: reproducible real mouse journey, deterministic pure tests and existing Windows Electron CI, plus manual pressure/OBS verification. Do not conflate green packaging with manual acceptance.

## Next workflow
A dedicated animation dock and ruler, all layer tracks, selected layer and playhead, frame/time controls, add/edit/delete/retime/undo, playback and seek with frame-accurate evaluation, save/reopen and published output. Reuse proven motion tooling where it fits. Preserve keyframe times, effects timing, existing files and real event timing. Finish existing layer-pose animation before expanding property channels or curve editors. Do not claim the latter already exist.
