# Development

Overlay Studio is a Windows x64 Electron application. It uses its own application ID, application-data directory and update feeds.

## Editor design

Overlay Studio is a local-first motion graphics and typography studio for streamers. Creators design a scene, animate its layers, test it locally and use it in OBS. An alert adds an event trigger. An ad can add live break timing. Video editing and clip sequencing are outside this workflow.

- Keep document actions, typography, canvas controls and the right inspector in consistent locations. Share control implementations where possible. Show event fields, countdown options and other specialized controls only when relevant.
- Start with the selected object. Keep text editable, expose materials and effects in the inspector and make animation easy to preview without sending anything on air.
- Use Overlay Studio for sample names. Preserve real event fields, custom text, existing projects and saved OBS targets. Never replace a creator's name with a sample on a live event.
- Review changes in a stream screen, a viewer alert, a layered ad and a timed message. Check narrow and wide windows, dock changes, Fit, zoom, preview, stop, undo, save and reopen. Verify that the same action has the same meaning throughout.

## Editor coverage and release checks

Use this matrix when changing an editor interaction. A passing source test alone does not establish that the desktop layout works. Run the Windows Electron suite on the packaged revision as well.

| Workflow | Implementation and automated checks | Remaining checks or limits |
| --- | --- | --- |
| Navigation | One viewport and controls, separate document views. Electron checks wheel anchoring, Fit, Output frame, manual zoom, panning and dock changes. | Check a physical mouse, trackpad, high DPI and fullscreen on multiple monitors. |
| Guides | Background grid with adaptive major lines. Tests cover low zoom pixels, snap spacing, Alt bypass, rotation and alignment guides. | Transparent artwork reveals the grid. Inspect difficult low-contrast colors manually. |
| Documents | Preset and custom canvas sizes, separate output size, editable HTML, folder picker and local asset shelf. Model and Electron tests cover resizing, undo, inserts, saving and reopening. | A standalone message follows its OBS source dimensions. Storage limits are documented in README. |
| Layers | Single and multiple selection, ordering, visibility, lock, grouping, transforms, alignment, distribution, duplicate and copy. Gesture and desktop tests cover drag, history and grouped actions. | Group tree, nested selection, group paste, ungroup and stack movement. Verify drag targets with a long list and locked siblings. |
| Artwork | Stream and social presets, branded demo data, thumbnail shortcut, shapes, freehand strokes, polygon paths, arcs, gradients, effects, typography and keyframes. Tests cover model round trips, canvas gestures, playback and PNG rendering. | Bézier handles, editable path text, geometric masks, image brushes and animation tracks. Check unusual fonts and pen pressure hardware. Brush width and opacity use sliders. |
| Media | Embedded images and muted video, HTML and still export, optional FFmpeg clip output. Electron exercises a VP8 clip with 3 MiB of EBML padding, including undo, reopen and first-frame color. Model tests check the exact 16 MiB clip boundary. Visual HTML has a separate 32 MiB limit. | Verify target decoders, alpha and installed encoders on the streaming PC. No audio track editing or video sequencing. |
| Alerts and ads | Scrolling and stationary layers share the collection editor, components, animation tools, local tests, one queue and one Twitch subscription socket. Linked OBS sources keep their original file paths. Tests cover mock events, expiry, export and playback. | Verify live sign-in, reconnect and real break timing off air. A second enabled source runs independently. |
| OBS | Local preview, saved-file drag, targeted projection and refresh. Protocol and file tests use doubles. | Verify in a private OBS scene on one and two PCs. Check source size and credentials after an upgrade. |
| Interface | Shared button states, typography, inspector and update signal. Electron checks width, layer actions, pending update styling and history. | Check focus, contrast, wrapping and hit areas across interface scales. |
| Platforms | Windows x64 nightly installer and integrity manifest through Actions. | Linux packaging and Meld integration remain future work. |

### Editor regression checks

- [ ] **Compare scrolling marquee entry with live OBS.** The editor now uses the visible travel span in Fit and the selected canvas dimensions in Output frame. Electron samples the start, entry and exit of two passes in each view. Original report follows. In Alerts & Ads → Ads → Scrolling marquee, a right-to-left pass starts at the far right edge in OBS but first appears partway across the editor. The editor already exits fully off the left edge. Compare a 1920 × 1080 canvas with Live Sync on, centered placement and a 50-second pass. Verify the text enters from beyond the right edge of the output frame and clears the left edge on every pass in both Fit and Output frame views. Preserve the existing OBS playback.

- [x] **Limit zoom-out to Fit on both canvases.** In Design Studio (including thumbnails), alerts, layered ads and timed messages, stop zooming out once the full canvas fits the viewport. Calculate the minimum zoom from the current canvas and viewport dimensions. Apply it consistently to the wheel, buttons, shortcuts, slider and typed percentages. Recheck after resizing the canvas or window, toggling fullscreen or changing dock widths. Preserve zoom-in, panning and OBS output dimensions.

### Final DEFCON audit and cleanup

- [ ] After the maintainer reviews the nightly and confirms the checklist is complete, record the current nightly commit and review the entire codebase at that revision. Remove confirmed dead code, obsolete workarounds and duplicate implementations. Check for regressions, resource leaks, security issues and inconsistent behavior across editors, exported overlays, OBS integration and updates. Preserve compatibility with existing projects, settings and linked sources. Add regression tests for defects found, repeat the verification matrix on the cleaned revision and document any unresolved findings or untested workflows.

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

### Local alert playback

Run `npm run test:studio` after installing dependencies to exercise collection editing, playback, export and native capture in Electron. Packaging runs this check automatically.

An exported collection accepts a browser CustomEvent named `OverlayStudioTrigger`. With OBS WebSocket, send a single obs-browser `emit_event` vendor request with that event name. Its event data is an object with `target` (the saved project's sourceId), `type` (follow, subscribe, resub, gift, cheer, raid, ad or all) and optional `event` (Twitch-shaped event data). Missing event data uses a sample. Each trigger joins the same local FIFO as Twitch notifications. No WebSocket service is required for playback inside the source. OBS WebSocket is used for remote test commands. Do not include credentials in vendor events.

Twitch EventSub uses a single session per loaded collection. The browser source registers each configured type on welcome and routes by subscription type. On a Twitch-requested reconnect the new session inherits subscriptions. A fresh connection after a disconnect subscribes again. Browser storage is scoped to the source ID and public client ID.

## OBS preview verification

Design Studio and layered Ads/Alerts send targeted continuous rehearsals separately from the real alert queue. Use a freshly exported browser source. Automated tests cover target filtering, hold, resume, current-draft delivery against stale saved revisions, session media reuse, expiry and Stop. Before promotion, check real OBS with rapid drags, strokes, idle playback, large saved media, source refresh and WebSocket loss. Confirm saved artwork returns on Stop and alerts remain independent.

## Nightly editor checklist

Read [handoff](HANDOFF.md), [QA](QA.md) and [architecture](ARCHITECTURE.md) before starting. Carry unresolved items forward. An implementation or an automated test alone does not constitute manual sign-off.

| Area | Implemented on nightly | Verification still needed |
| --- | --- | --- |
| File operations | Native Open and Import, project Save, Save As and Export, repeated cancellation, drop support, SVG converted to pixels | Repeated Windows shell operations, slow folders, focus after What's New |
| Selection | Transparent hit areas, resize and stretch, rotation grip and Shift snapping, viewport lock | Multi-monitor scaling and rotated groups in both workspaces |
| Background | Shared charcoal, light, checkerboard, original theme and custom color, grid opacity | Contrast against real artwork |
| Effects | Rendered alpha for seven effects, placement control, selection propagation, scrubbing and export | Check contiguous group silhouettes, interleaved stacks and complex part masks |
| Animation | Layer presets, timeline playback, pose navigation, lane seeking, record, scrub and retime | Test real streamer designs and frame timing |
| OBS | Quick test, Live sync, Endless hold, Stop, settings and remembered target type | Real OBS session, scene changes, connection loss and large saved clips |
| Existing workflows | Thumbnail, visual overlays, alerts, linked ads, updater, pairing and quick drag | Recheck after every cross-editor change |

Run the repository checks on the exact Nightly commit. Record follow-ups before the next cycle. The maintainer approved 1.3.0 promotion. The new DEFCON source audit and regression inventory are recorded in DEFCON-AUDIT.md; physical review remains pending.


### Stabilization regression contract

For new or updated behavior, map every affected production module and acceptance area in tests/coverage-manifest.json; amend the corresponding regression tests, then append a uniquely identified record in tests/change-coverage.json. A maintenance-only record requires a factual rationale. Run `node tests/coverage-contract.cjs --base <prior-commit-sha>` on the committed candidate; Nightly checks this against the actual push base. A passed inventory is not proof of coverage quality. Review failure-path assertions, verify regressions red on old code when feasible, and retain independent Windows Electron and physical QA. Issue #1 currently freezes functionality and promotion outside the explicitly approved Nightly 85 → 1.4.0 consolidation. Keep the audit and physical QA open. Issue #2 is deferred.

### Nightly numbering (effective after workflow run 77)

Existing published versions remain unchanged. Beginning with workflow run 78, the installed Nightly number advances only after a successful complete Windows workflow; failed or cancelled attempts reuse the next available version. GitHub's immutable workflow run number/ID still identifies each attempt. The allocator checks complete paginated history from successful run 76, including earlier successful rerun attempts. If history is unavailable, deleted, unresolved or inconsistent, fail closed rather than guess a version. Do not delete historical Nightly workflow runs or rerun a successful build; retry a failed run or push its correction. Queued jobs are serialized (a running job is no longer cancelled by a new push). The installer artifact keeps its original name for older clients; the version marker artifact and manifest distinguish the successful Nightly number from the workflow run number. Older installed updaters may display the raw run counter once until upgraded. Do not change historical release tags or promote as part of this policy.
