# Changelog

## Unreleased

## 1.4.0 — 2026-12-22

Consolidated release of the full Nightly 85 application code, including the expanded drawing, animation, import and OBS workflows.

### Before updating

- Back up editable HTML and projects before upgrading. Older versions cannot edit the new multi-stroke drawing layers.
- Save a copy of existing layered overlays in this version and refresh the matching OBS browser source once. Live Sync still uses the existing browser-source runtime.
- Automated and Windows Electron checks passed on Nightly 85, including 1–100 MiB cold rendering. Physical OBS/LAN, pen input, installed upgrade and native clip encoding remain under review. The source audit and proposed native Live Sync presentation receiver are not complete.
- PSD, SVG and OpenRaster editing supports a subset of the original formats; unsupported features are explained. FFmpeg is required for supported animation clip export.

### Drawing, layers and canvas

- Draw on a real drawing layer with many separately editable strokes. Create another layer explicitly; change color, width and stroke style, edit curve points or erase a chosen stroke. Move, resize, hide, lock, duplicate and animate the whole drawing layer. Save/reopen without flattening, and preserve older individual Path artwork.
- Keep Draw armed between strokes with dedicated Select/Draw/Path controls, editable smoothed curves, dots, independent stroke color and width, and one undo per committed stroke. Cancel a pending stroke without moving existing art.
- Keep very small resized drawings editable when erasing strokes, avoid repeated stroke hit lookups, and preserve a linked scene’s last saved drawing when inherited growth would exceed its point limit. Reconnect the link automatically once room is available.
- Make thin vector strokes selectable with a small screen-pixel tolerance at Fit and other zoom levels, including rotated artwork. Hit testing follows the actual curve, leaves transparent areas accessible to underlying layers, and never changes exported artwork.
- Move layers and nested groups in Group tree. Use My assets to find and repair missing links in the active design or event.
- Rename, grouping and layer ordering commands are now available through the desktop Edit menu as well as canvas shortcuts.
- Restore shows font and OBS target hints before replacing a project. Switching workspaces keeps multi-selection. Use F2 to rename, or Escape to cancel a live inspector edit.
- Double-click a layer name to rename it. Lock placement while editing text and appearance. Arrange also offers a grouped three-line title.
- Use pen pressure in Retouch to vary the brush or eraser diameter. Freehand drawing keeps intermediate pointer samples. Retouch preserves PNG quality for edits up to 8 MiB when the project has room.
- Selection handles follow straight lettering, Bézier curves and extending component parts. Timers measure the new lettering when their display changes.
- Use Arrange to equalize horizontal or vertical gaps. Reverse a path with its handles, or open and close a text path.
- Apply Position & motion anchors to the whole selection and snap groups by their outside edges. Drag near the edge of a long Layers list to scroll. Selected layers can move even when another selected layer has reached the top or bottom.
- Curved, stretched and path text now use measured lettering for selection, snapping, resizing and rotation. Text effects have room beyond the layout frame.

### Animation, typography, materials and video

- Move animation into a dedicated canvas-bottom dock with all layer tracks, time ruler, playhead and pose properties. Preview controls sample the same segment easing as playback; retime the last pose later without changing the full preview range until committed. Preserve exact capture time, undo/redo and saved HTML.
- Click animation lanes or drag a keyframe to the selected preview frame rate. Cancel a drag without changing the pose; named event variants keep their own timeline selection.
- Keep Neon wipe and Light sweep aligned to the selected frame when scrubbing or exporting stills and clips. Live playback remains continuous.
- Open supported RGB PSD artwork as separate pixel layers. In Layer keyframes, set an in point and an out point to rehearse a section on repeat without changing published playback.
- Try Wave, Double wave, Bubble, Bulge, Pinch, Perspective and Circular lettering. Adjust text finishes in Materials, customize glow softness and fire cores, or reverse a sweep.
- Choose a blend mode for artwork within a scene. Set easing per pose and loop or alternate design keyframes in published HTML. Triggered animations remain finite.
- Neon wipe follows outer and inner edges as the light moves. Use Light sweep to highlight the surface. Double-click text to edit it in Properties.
- Refresh lettering, selection and effect bounds after fonts finish loading.
- Scrub a standalone timer or motion cycle without adding keyframes. Preview up to the first minute when no keyframes are set.
- Copy motion between layers, try Rise, Bounce and Swing or start an event with the Halo preset.
- Add a transparent Timer layer to any design or event. Start a duration when the source loads or count down to a specific date and time. Style it like text and choose what appears at zero.
- Light sweep follows the measured width of the lettering. Effects use the object's silhouette and resize with the artwork. Scrolling layers clear the frame even when rotated or stretched.
- Keep unchanged video playing when editing artwork or sending a new revision of the same Live sync rehearsal. New sessions, real events, media replacements and Stop still start the appropriate new playback. Re-export and refresh existing OBS HTML once for the updated receiver.

### File formats, projects and reusable assets

- Open PSD through the maintained ag-psd reader. Choose separate pixel layers or the saved merged appearance; text and Photoshop layer-style limitations are explained before replacing your design. Invalid files show an actionable message.
- Open layered OpenRaster (.ora) artwork with Open design. Review conversion warnings, then save as editable HTML. Use Resend during Live sync after OBS reloads, or choose a published source to refresh on the connected PC.
- Open simple SVG artwork as editable shapes and text using Open design. Import media still creates a flattened copy. Unsupported SVG features are reported before replacing your work.
- Import images and animated GIFs up to 8 MiB each. Studio can recognize supported files missing a media type and checks that they decode before adding them.
- Select or drop multiple media files to add them together. Undo removes the batch in one step. Drop one HTML design to open it. Import media and Open design remember separate folders during the session.
- Optional Local recovery in Project folder keeps two recent visual drafts on this PC. Edit menu clipboard commands now route to layers on the canvas. Linked and layered marquee countdowns share playback timing.
- Project folder now offers visual scenes and experimental .osproj backup and restore. Backups include embedded media and layered events. Keep external fonts, custom HTML, standalone linked ads and account configuration separately. Publish each browser source separately.
- Duplicate a scene independently or link it to an existing design. Import selected scenes from backups, optionally include My assets and check new backups for corruption. Step by one frame at 24, 25, 30, 50 or 60 fps in Layer keyframes.
- Share individual component-part appearances in My assets and linked scene copies. Customize one part locally without detaching other parts; visibility and opacity remain independent.
- Use Layers → Arrange → My assets to share selected properties between layers and scenes. Editing an inherited category makes it local. Positions remain independent.
- Open design works from any editor. File actions that need layers now offer to copy a linked marquee into the ad collection first.

### OBS, Ads and Alerts

- Restore Endless and Live sync in layered Ads and Alerts, including after saving. Real events retain priority; stopping rehearsal returns the source to its normal output. The position grid and padding now edit layered marquee placement. Save and refresh existing layered browser sources with the updated runtime.
- Send the current Ads, Alerts and visual draft to OBS even when it has an older saved revision loaded. Reuse media only within the transmitted Live sync session; Resend restores current assets. Prevent cancelled preview receiver creation from leaving a phantom target and keep native file dialogs mutually exclusive.
- Live sync refreshes the complete transmitted media cache on schedule, even while edits continue, to recover from a silently reloaded source. Resend remains available for immediate recovery.
- Large visual drafts now stream to updated OBS sources in pieces. Live edits reuse unchanged media. Local Add to OBS can create a saved browser source or refresh an exact match. Visual HTML supports up to 128 MiB.
- Prevent queued OBS requests targeting changed connections, recheck stream/record state before source changes, and keep the alert queue advancing when an event is malformed or cannot render.
- Live layered ads follow the remaining Twitch break duration.
- Pausing Live sync holds the current artwork even with an OBS request in flight. Failed previews leave the previous target preference intact.

### Reliability, saving and updates

- Fix Discard & exit after opening PSD, SVG or OpenRaster and when switching between new/parked scenes. Keep the unsaved-change guard and explain save or exit failures in the dialog.
- Refuse corrupted saved source or layer IDs that would silently change when reopening a design; preserve legacy files that lack IDs. Keep normalized color values correctly typed.
- Protect unsaved linked marquee edits during asynchronous open, restore and folder discovery; prevent competing save and close operations. Bound downloaded Nightly manifest reads and fail incomplete asynchronous regression tests.
- Keep saved visual file identity when opening from Project folder or saving through the native menu. Refuse changes made externally since Open/Save; reopen or Save As without modifying the newer file. Fix first-use Stop OBS and reject stale marquee source refreshes; consolidate browser-file matching and remove confirmed unused code.
- Stabilize native file reads and saves, including refusing conflicting synchronized-file changes and corrupted editable HTML. Validate imported media signatures and decoded dimensions, and keep pending save and edit gestures scoped to the current document.
- Keep drawing endpoints valid after fractional transforms and preserve existing marks when adding strokes. Prevent updating or restarting Studio during a pending project open, save or import; respect any late editor veto without closing previews.
- Verify the installed Nightly against its exact successful build version, including retry builds. Check for Updates and Verify Install Now are independent actions.
- Keep Nightly versions consecutive across unsuccessful build attempts. Separate the GitHub Actions run number from the displayed and installed Nightly version.
- Gate Nightly packaging on a current-feature regression inventory and changed-behavior tests; add repeatable synthetic large-source QA fixtures for physical OBS tests.

## 1.3.0 — 2026-12-18

### Fixes

- Addressed intermittent Open Design failures by using a native file dialog that resets after cancellation or an error.
- Fixed clicks on transparent parts of a selected shape moving the workspace. The rotation handle is easier to grab. Hold Shift to rotate in 15° steps.
- Fixed clipped glow on arrows and rectangular effects around text. Fire and glow now follow the visible artwork.
- Fixed the grid obscuring objects or disappearing at low zoom. Grid lines stay behind the artwork, and zoom stops at Fit.
- Restored keyboard undo and redo. Returning to a saved video edit no longer triggers a false unsaved warning.
- Fixed large video projects failing during export. An embedded clip no longer needs to fit inside a browser address.
- Corrected marquee travel in the editor and added continuous OBS previews so you can keep editing without restarting a timed test.

### Design Studio and Alerts & Ads

- Create stream graphics, thumbnails and animated alerts in a shared workspace. Scrolling marquees are available as an ad template.
- Move selected objects from anywhere inside their bounds, rotate and resize with handles, reorder layers and group artwork. Use the grid, alignment guides, wheel zoom, pan and Lock view for precise placement.
- Choose a neutral background, checkerboard or custom color and adjust grid opacity without affecting exported artwork.
- Animate layers with presets, editable keyframes and timeline playback. Apply effects to visible lettering, shapes and masked artwork.

### Files and media

- Open Design uses the native Windows picker. Import media adds assets to the current design. Save and Save As retain editable HTML, while Export offers image and animation formats.
- Import SVG artwork as a still image. Embed silent looping MP4 or WebM clips up to 16 MiB each in visual projects up to 32 MiB. Undo history shares unchanged media.
- Save and reopen projects with masks, curved text, paths and media edits. Video export requires a supported FFmpeg installation.

### OBS and updating

- Settings now glows when an update is available or ready to install.
- Test a configured OBS source in one click. Live sync follows edits, Endless holds a preview and Stop OBS restores saved content. The gear opens preview settings.
- Re-export the matching HTML or save a new preview source and refresh it in OBS once to enable continuous previews. Unsaved preview data is limited to 2 MiB. Larger clips can use the matching saved HTML.
- Save alerts together for sequential local playback in one OBS browser source. Test on a private scene before going live.

## 1.2.0 — 2026-12-16

Initial public release of Overlay Studio.

### Added

- Integrated Design Studio and Ad Designer with shared settings, Twitch authorization and OBS WebSocket connection.
- Visual artboard with editable layers, text, images, shapes and grouped stream components.
- 30 editable presets for live stream overlays, stream screens, channel graphics and social media.
- Webcam and chat frames, lower thirds, banners, social cards, scoreboards, goals and other stream graphics.
- Individual component-part styling, installed and bundled fonts, surface finishes and animated text materials.
- Stackable glow, pulse, fire, electric, light-sweep and shadow effects.
- Contextual typography tools, nine-point positioning, snapping, resizing, crop controls, motion and transitions.
- Editable HTML, transparent PNG and WebP export with independent output dimensions, fit/stretch options and protected replacement of existing visual exports.
- Saved-file drag into OBS, contextual file reveal and an isolated Custom HTML editor.
- Dedicated ad marquee design, optional automatic Twitch ad detection and OBS live testing.
- Copy-import or explicit linking of existing Ad Overlay Studio marquees.
- Separate installation profile and stable, PTR and Nightly update channels with installation integrity verification.

### Improved

- Shared workspace navigation, compact and resizable inspector, quick materials shelf, canvas zoom and preview backgrounds.
- Canvas selection and dragging with whole-component movement and individual part selection.
- Save, Discard or Cancel when an update encounters unsaved work.
- PNG/WebP filename validation and resting-layout capture for still exports.
- Consistent Overlay Studio product branding and repository links, preserving existing application identity, configuration and installer compatibility.

### Current limitations

- Scoreboards, event cards and goals use manual values rather than live event bindings.
- Static image exports do not retain animation or editable layers.
- Custom HTML preview is isolated and does not execute scripts.
