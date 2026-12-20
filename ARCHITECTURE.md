# Overlay Studio editor architecture

The application creates local graphics and animations for streamers. Design Studio and Alerts & Ads retain separate document state. They share a viewport and visual authoring controls. Avoid adding an independent editor per template.

- Setup.html defines the shell. js/editor-view.js moves the shared viewport and zoom controls between panels. js/overlay-suite.js controls selection, history, drawing, media, previews and the timeline. Maintain artwork coordinates independently of screen zoom. The editing backdrop and grid never become layers.
- js/overlay-model.js validates project data on import and export. History keeps immutable media strings by reference. Save editable HTML separately from rendered files. Desktop IPC exposes approved file handles, with dialogs in desktop/main.cjs and operations in desktop/overlay-export.cjs. Keep custom code isolated. An SVG import is rasterized through an image before embedding.
- js/overlay-render.js supplies the visual editor and self-contained HTML runtime. Its serialized functions must be self-contained. Apply filters outside clipping masks. desktop/overlay-raster.cjs seeks video, SVG and Web Animations in a network-disabled renderer. Changing the runtime requires re-exporting browser sources.
- Linked marquees use the standalone src/overlay-runtime.js and js/designer.js. Regenerate js/source-bundle.js with python tools/build.py. Preserve existing tickets, settings and OBS source paths.
- js/obs-test.js serializes OBS requests. Timed alerts share a local queue. Continuous previews target a specific non-alert browser source with a renewable lease. Remember only the target preference. Require explicit activation. Stop and lease expiry restore saved content.

Use [EDITOR-ROADMAP.md](EDITOR-ROADMAP.md) as the authoritative inventory and acceptance checklist. Review [the workspace proposal](workspace-review.svg) before changing panel structure.
