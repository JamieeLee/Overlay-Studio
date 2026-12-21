# Nightly acceptance checks

For Issue #1, start with the build-specific [staged stabilization checklist](QA-STABILIZATION.md). This older inventory remains open for detailed acceptance and additional regression investigation.

Each row remains open for manual verification. Record the build, environment, result and failure details. Never include credentials or private project contents.

| Workflow | Report and acceptance criteria |
| --- | --- |
| Open | The dialog could disappear until another menu was used. Try File, Ctrl+O and the toolbar repeatedly. Cancel, reopen the same HTML, visit What's New and Settings, switch workspaces and repeat. No duplicate dialogs or lost unsaved changes. |
| Project and assets | Import a transparent PNG, SVG and short MP4. Drop a photo. Save a project, Save As a copy, export PNG and reopen the original. Check that unrelated HTML cannot be overwritten. |
| Arrow | Drag from a clear corner inside its selection. Resize from sides and corners. Rotate freely and with Shift. Undo each step. Lock view, try wheel and middle drag, then move the arrow. Lock the layer separately. |
| Text bounds | Use an arched title at 79° with 351% horizontal and 247% vertical stretch. Select an outer letter, resize, rotate and snap to another layer. Check both sides of the arc and the exported glow. Repeat for text on a path and a viewer event. |
| Batch media | Import two files, undo once, drop a broken image alongside a valid one and verify neither is added. Drop a single HTML design. Verify separate media and design folders. |
| Layer stack | Select multiple layers including the frontmost one and raise the selection. Check member order, locked siblings and undo. Drag near either end of a long list and cancel. Anchor a rotated group to a padded corner and verify member spacing. |
| Linked ad | From the File menu, cancel the offer to copy a linked message, then accept and export. Verify the original pairing and custom CSS stay intact. |
| Workspace | Use the dark, light, original, custom and checkerboard backgrounds. Change grid intensity and zoom to minimum. No grid over opaque objects, no editor colors in output. Repeat on the ad surface. |
| Materials and effects | Compare neon on arrow, fire on letters, pulse on a ring, shadow on a PNG, electric on a path and sweep on masked video. Check groups, part selection, toggles and stacking. Compare preview, exported still, clip and OBS. |
| Effect boundaries | Compare the first and last letters on an Aurora title with stretch and a 79° arc. Verify Automatic, Surface, Outline and Ambient. Check both ends of Light sweep. Repeat with a rotated label and an arrow. |
| Countdown | Test a standalone transparent timer, two independent timers on Starting soon and a timer in an alert. Check duration, target time, zero, hide and message. Compare preview, scrub, saved HTML, live edits, scene changes, PNG and clip export. |
| Motion | Select an object, Animate, try a preset, record another pose, drag a diamond, scrub, play, pause, move between poses, undo, save and reopen. Confirm the same timings in output. |
| OBS | Use a private scene. Configure the saved design or preview receiver once. Verify one-click testing after restart. Move, draw, pause edits, resume, wait beyond 20 seconds, disconnect and reconnect, stop. Confirm the original returns, a second source stays untouched and queued live events keep their order. |
| Pen and mouse | In Retouch, vary pressure during a stroke and compare with pressure off. Check paint, erase and restore at partial opacity. Undo, redo, apply and reopen. Check rapid freehand strokes on the main canvas. |
| Editing across workspaces | Shorten a wide title to one letter and lengthen it again. Compare handles to text at each step. Reverse a curved path twice, change text direction, undo and reopen. Arrange three differently sized rotated layers with equal gaps. Copy a motion onto multiple layers and compare timings. Repeat in a viewer event and a layered ad. |
| General | Check narrow and fullscreen layouts, Project folder, drag to OBS, thumbnail export, linked marquee endpoints, ads, alerts, updater indicator and What's New. Keep the current GitHub guide link until a dedicated guide is ready. |

Automated coverage includes Node model and gesture tests plus Windows Electron interaction and raster tests. The picker bridge and OBS event transport are simulated in the interaction tests. Native Windows shell and live OBS checks require manual review.

### B04 physical acceptance (pending)
Repeat at 1, 2, 5, 10, 25, 50 and 100 MiB on local and two-PC OBS. Record build, host, browser plugin, file bytes, transfer time and visible result per size. Add while idle, repeat without duplicates, preserve custom names and other sources. Check transparent edges over color, masked motion and media, countdown continuity, both marquee directions and alert queue. Move a layer, replace media, pause, disconnect, recover and stop. Save, let remote files synchronize, close Studio completely and restart OBS. Compare first frame, playback and triggers. Reopen backup on clean Windows. No passing status from request acknowledgement alone.
