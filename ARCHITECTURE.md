# Overlay Studio editor architecture

The application creates local graphics and animations for streamers. Design Studio and Alerts & Ads retain separate document state. They share a viewport and visual authoring controls. Avoid adding an independent editor per template.

- Setup.html defines the shell. js/editor-view.js moves the shared viewport and zoom controls between panels. js/overlay-suite.js controls selection, history, drawing, media, previews and the timeline. Maintain artwork coordinates independently of screen zoom. The editing backdrop and grid never become layers.
- js/overlay-model.js validates project data on import and export. History keeps immutable media strings by reference. Save editable HTML separately from rendered files. Desktop IPC exposes approved file handles, with dialogs in desktop/main.cjs and operations in desktop/overlay-export.cjs. Keep custom code isolated. Import media rasterizes SVG; Open design converts the supported SVG subset into editable layers. Unsupported content is refused before replacing the current document.
- js/overlay-render.js supplies the visual editor and self-contained HTML runtime. Its serialized functions must be self-contained. Apply filters outside clipping masks. desktop/overlay-raster.cjs seeks video, SVG and Web Animations in a network-disabled renderer. Changing the runtime requires re-exporting browser sources.
- Linked marquees use the standalone src/overlay-runtime.js and js/designer.js. Regenerate js/source-bundle.js with python tools/build.py. Preserve existing tickets, settings and OBS source paths.
- js/obs-test.js serializes OBS requests. Timed alerts share a local queue. Continuous previews target a specific design, layered ad or alert collection/receiver with a renewable lease. Real notifications and actual ad timing take priority over rehearsal. Remember only the target preference. Require explicit activation. Stop and lease expiry restore ordinary published playback or alert transparency without clearing real events. Saved HTML needs one re-export and refresh to adopt the revised runtime.

Use [EDITOR-ROADMAP.md](EDITOR-ROADMAP.md) as the authoritative inventory and acceptance checklist. Review [the workspace proposal](workspace-review.svg) before changing panel structure.

### Ownership after the scene changes

- js/edit-session.js owns provisional inspector edits. A gesture has a document, layer, part, history and revision. The caller commits once on change or restores the previous snapshot on Escape. Range, color, component, effect and finish controls use the same mechanism. Pointer geometry, drawing and paired marquee history still have separate gesture handlers.
- js/scene-project.js owns event-scoped chained property links, resolution, validation and the portable visual project schema. It depends on the normalized model. It never reads a filesystem or sends an event. js/overlay-suite.js owns open editor state and passes only visual documents and two allowlisted target choices to this service. desktop/main.cjs handles native archive dialogs and temporary file replacement.
- The renderer serializes resolved values. Neither editor-only module is required for playback. A published scene is a snapshot. Republish dependent scenes to distribute edits to the stream PC. The archive deliberately excludes OBS connection settings, passwords, Twitch pairing and arbitrary code.

- js/editor-commands.js describes layer commands for both native menus and browser shortcuts. OS text operations remain native. js/vector-import.js converts accepted SVG attributes to model primitives without injecting XML. The existing media route continues to rasterize SVG. Opened SVGs receive no overwrite handle and publish as new HTML.
