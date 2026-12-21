# Nightly handoff

**Current stop area — Issue #1 stabilization.** Nightly 72 passed the P0 Windows tests and packaging at a59033f0. See [DEFCON-AUDIT.md](DEFCON-AUDIT.md) for the subsequent audit candidate and remaining gates, and [QA-STABILIZATION.md](QA-STABILIZATION.md) for the one-person physical checklist. Maintainer extended the freeze: continue the source-level cleanup/audit before any manual testing. Nightly 74 (d3296922, [run 50870241119](https://github.com/JamieeLee/Overlay-Studio/actions/runs/50870241119)) is a verified automated baseline, not QA authorization. Nightly 75 candidate replaces stale-file preview assumptions with current-draft delivery, fixes receiver cancellation and protects native picker concurrency. Nightly 75 (925406ee, [run 50871950227](https://github.com/JamieeLee/Overlay-Studio/actions/runs/50871950227)) passed all Windows tests and three artifacts. Candidate 76 adds linked startup/open/discovery versus write/close exclusion, late dirty confirmation, bounded Nightly manifest reads and mandatory async integration completion. Final model-boundary candidate refuses silently changed corrupted IDs and enforces string colors. See DEFCON-AUDIT.md; review exact Windows result and remaining audit gaps before any manual QA. Confirm the final exact successful candidate in Issue #1 before testing. No feature work or promotion until maintainer approval. Issue #2 public Nightly and account-free feedback follow audit/QA. Historical checkpoints below are not the current priority.

Nightly 70 (72b673e) passed Windows packaging and both artifacts, frame-aligned timeline lane seek and cancelled retime, linked component border appearance, nested PSD folder reopen, seven effects × four placements on seven surfaces and seven cold sizes. Nightly 69 failed the first lane fixture. Next verify the B04 periodic full-asset recovery candidate on Windows. Continue T02 markers, S01 part unlink/undo and source replacement, external F02 folder fixtures, B04 two-PC and physical gates, and queued B05 bug-report design. Keep the full execution index in EDITOR-ROADMAP.md active. Nightly only.
Start with [the authoritative implementation matrix](EDITOR-ROADMAP.md#authoritative-implementation-matrix). Retain open criteria through every handoff and update evidence by ID.

The baseline for the architectural review is Nightly 57 (ba8353a). The current changes include dynamic selection geometry and font reflow, Neon wipe, path editing, motion transfer, equal gaps, Halo, media limits, pen pressure in Retouch, timer seeking, live ad timing and reuse of saved media. Verify the latest commit in Actions before relying on its build. Confirm the Windows job reports all seven effects and all four placements for arc, straight, arrow, path, ring, mask and typePath. See QA.md for remaining physical checks. Keep QA.md open until actual results are recorded.

## Continuing editor work

Treat each change as a workflow across Design Studio, thumbnails, viewer alerts, layered ads, linked marquee compatibility and exported output. Keep the navigation split and the shared viewport. Marquee stays an Ads template. Preserve the original local OBS source and pairing. Review the following alongside DEVELOPMENT.md and QA.md at each handoff.

| Area | Implemented or covered by tests | Open verification and follow-up |
| --- | --- | --- |
| Selection and typography | Rendered text and path bounds, rotation, stretch, curve, outline, gradient, path text, drag inside selection | Test font changes, unusually long event names, live countdown changes, clipping and hit targets at high DPI. Media keeps its crop frame. Check transparent margins and custom masks separately. |
| Drawing and layers | Freehand, points, Bézier handles, reverse path, masks, image brush, eraser, hierarchy, stack ordering, equal spacing | Pen pressure hardware, drag across long lists, nested groups with locked siblings, repeated undo and redo. |
| Artwork and motion | Thumbnail and social sizes, stream screens, chat and event templates, shared materials, effects, poses and timing | Review distinct layouts and legibility. Compare every placement on letters, path text, strokes, masked media, grouped artwork and component parts. Check combined effects and animation in PNG, clip and browser output. |
| Workspace | Fit and Output frame, zoom floor, cursor zoom, pan and lock, backgrounds, grid behind artwork, snapping and guides | Physical mouse and trackpad, fullscreen, monitor changes, contrast, font picker, focus and button sizing. |
| Projects | Native open, batch import, project folders, local asset shelf, editable HTML, stills and optional FFmpeg clips | Repeat open after cancellation and menus in Windows. Verify alpha, codecs and transfers to another PC. Preserve existing projects and never overwrite unrelated files. |
| Broadcast | Single local event queue, one-click preview, live edits, endless hold, timer, reconnection and stop | Run the 50-second marquee comparison in both views. Test real Twitch and OBS on one and two PCs, switching scenes and restoring targets. Check timer deadlines, completion, long events and queue order. |
| Delivery | Nightly notes, installer, updater manifest and Settings indicator | Check the actual update, settings migration and What's New. Keep Dev and Main promotion separate. After maintainer review perform the full DEFCON pass described in DEVELOPMENT.md. |
| Later | Windows x64 is the current target | Dedicated online guide, Linux packaging, MSI evaluation and possible Meld integration remain separate. |

The 1.3.0 release candidate carries the application code from Nightly 48. The maintainer approved promotion to Dev and Main before completing manual QA. Identify the current build from the successful GitHub Actions run for the exact nightly HEAD. Failed and cancelled builds are unavailable.

1. Read AGENTS.md, DEVELOPMENT.md, ARCHITECTURE.md and QA.md. Check git status, current branch and latest workflow before editing.
2. The editor pass covers file management, viewport interaction, backdrops, effect placement, keyframes and OBS quick controls. Verify all rows in QA.md. Preserve pending feedback across builds.
3. Check native file picker responsiveness, live OBS and display scaling first. Consecutive group members with the same effects share a silhouette. Interleaved members and differing stacks render independently to preserve z-order. SVG imports become pixels.
4. Preserve user work and branch history. Run python tools/build.py, npm test, python tests/nightly-notes.py and desktop syntax checks. Check Windows Electron tests and installer artifacts on the same commit.
5. Keep the separate DEFCON audit pending maintainer review. Verify release workflow results before reporting publication. At a development pause record unfinished work and verification status here.

## Current architectural pass

Nightly 58 passed Windows packaging and Electron checks. Subsequent work extracts inspector draft transactions and project serialization into separate editor-only modules. Verify the newest SHA before distributing. Use the matrix in EDITOR-ROADMAP.md for all 41 acceptance areas. Keep the proposed layout under review. Unverified items remain open even after a green build.

Nightly 59 (5d32409) passed Windows packaging and the linked project restoration fixture. The next candidate introduces command definitions and editable SVG conversion. See the further source trace, UX audit and test boundaries in EDITOR-ROADMAP.md.


## Stabilization checkpoint (Issue #1)
Nightly 71 passed CI, but maintainer-reported layered Ads/Alerts preview failure supersedes the green automation. Nightly 72 restores the missing modes and renderer handler, keeps real notifications independent, fixes layered ticker position/padding and adds regression tests (see EDITOR-ROADMAP). Full local suite and exact Nightly 72 Windows CI passed; physical OBS remains outstanding. The subsequent audit candidate adds regression coverage gates, file/IPC and OBS hardening; follow the current stop area above. Freeze all feature additions until audit and QA signoff. Issue #2 public Nightly and feedback are deferred.
