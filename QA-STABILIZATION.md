# Overlay Studio — stabilization manual acceptance

**Do not start until Issue #1 records the final pre-QA audited build and explicit readiness for maintainer testing.** Use only the successful build, exact commit and artifact run recorded there. This checklist is tied to that immutable revision; do not mix results from different Nightlies. The build version must match the installer manifest and Settings. The previous QA.md and roadmap remain authoritative for wider scope. This is a practical one-person plan: finish one session at a time, record failures once, and do not rerun automated pixel permutations by hand.

## Start here

- Build/version: __________  Commit / Actions run: __________  Date: __________
- Studio PC Windows / OBS / browser-source version: __________
- Streaming PC Windows / OBS / browser-source version: __________
- Local or LAN setup / display scale / FPS: __________
- Backup current Studio projects, exported HTML and OBS scene collection/profile. Copy rather than change a real source. Use a private scene, not a live stream or recording. Keep pairing and OBS passwords private. Install the exact verified Nightly. Confirm version, copy the installer and fixture artifact before the 7-day expiry.
- For legacy layered exports, Save a test copy in this version, refresh the corresponding OBS browser source once, or create a fresh dedicated preview receiver. For LAN, wait for the file to sync to the streaming PC before refreshing. This is a one-time runtime upgrade, not something required after every live edit.
- Mark each ID P (pass), F (fail), S (skipped), or N/A (not applicable) with a short note. No blank/skipped row counts as a pass. Stop immediately for lost work, wrong-source playback, broken Live sync/Endless, repeated crash, or unsafe install/update; report it before continuing.

## Session A — P0 smoke test (first, about 20 minutes)

| ID | Do this | Expected | P/F/S/N/A and notes |
| --- | --- | --- | --- |
| A01 | Create layered Ads with a marquee, save HTML, add the exact file as an OBS Browser source in a private scene. Test once. | Correct source plays once; no other sources change. | |
| A02 | Click Endless; wait beyond a normal timed test. Move via right inspector X/Y, canvas drag, anchor grid and padding. | Endless remains active; move controls are usable. Hold mode retains the transmitted version until Live sync/Resend. | |
| A03 | Enable Live sync, drag and change numeric X/Y, padding and anchor repeatedly; pause and resume. | New positions appear in OBS without export/restart; paused output holds, resume sends current edits. | |
| A04 | Save while editing, close/reopen saved ad, choose Endless and Live sync again. | Both modes available after save/reopen; right-side positioning still usable. Actual saved output persists. Before refreshing OBS, change a visible image and position, Save, then test once and Live sync; both show the current draft. Stop returns to the previously loaded published file until refreshed. | |
| A05 | Create alert with image/text and two variants (e.g. follow + raid). Save collection and refresh matching OBS file. Test once, then Endless. | Correct selected alert repeats only during rehearsal; source returns transparent when stopped. | |
| A06 | While Endless/Live sync active, type X/Y and use anchor/padding on supported layers, move by canvas; save, reopen and repeat. | No stuck controls; changes reflected for the selected event; no other variant moves. | |
| A07 | Switch event during hold/live, test other variant, click Stop OBS. | Old rehearsal stops; correct variant targeted; no stuck loop or unexpected source content. | |
| A08 | Leave Live sync enabled for over 20 seconds, edit, disconnect OBS WebSocket, reconnect and use Resend. | Heartbeats hold while connected, lease expires after contact lost; retry restores the newest draft, no wrong-source send. | |
| A09 | Test three sources (design, ad, alert); change target or OBS connection while a test is queued. | Only the selected matching source/receiver responds; no old queued instruction to a new connection. | |
| A10 | Stop rehearsal mid-play; test once again. | Normal saved design/ad behavior restored, nonplaying alert transparent; one-shot works. | |

If any A01–A10 fails, halt the checklist, document it, and return to Issue #1. The live-preview feature is the release blocker.

## Session B — actual broadcast / local OBS (15–25 minutes)

| ID | Do this | Expected | Result and notes |
| --- | --- | --- | --- |
| B01 | Standalone linked marquee, both directions, stationary/corner placements, padding and a 50-second test; compare with layered ad. Make an unsaved edit, open another marquee and cancel discard. | Timing and direction match; paired file/path and unsaved edit survive copy and cancel. | |
| B02 | If safe, trigger real follow/sub/raid or actual ad with rehearsal active, then two events close together. Use real notifications only when available; sample tests do not count as real. | Real notification takes priority, FIFO stays ordered, actual ad countdown not reset by rehearsal; rehearsal may resume after real event. | |
| B03 | Browser-source refresh/reload with active Live sync; edit after reload; use Resend and allow periodic full recovery after two minutes. | All media returns, small edits preserved; stop restores saved state. | |
| B04 | Hide/show source, switch scene, check source-specific target selection. Add while idle twice. | No duplicate source, custom source name and unrelated source preserved. | |
| B05 | Save and close Studio completely; restart OBS. Check saved design, alert transparency, timer and actual trigger when available. | Published overlay operates independently, no Studio background process required. | |
| B06 | Attempt Add/Refresh while recording a private test (not streaming); stop recording and retry after verifying path. | Unsafe operation refused, then works when idle. | |

## Session C — streaming PC / LAN (25–35 minutes)

| ID | Do this | Expected | Result and notes |
| --- | --- | --- | --- |
| C01 | Use streaming PC WebSocket (configured port, usually 4455), verify correct host. Use List OBS files and exact path on that PC. | Correct remote list/path, no assumption that local and remote drive letters match. | |
| C02 | Repeat A02–A08 for layered ad and alerts, with a second unaffected target. | Actual streaming PC preview tracks edits; stop and event switching target correctly. | |
| C03 | Save a revised test HTML on design PC, wait for OneDrive/other sync, refresh selected published source. | Correct updated file; no stale/local-only path and no collateral refresh. | |
| C04 | Change the test copy externally after opening, attempt Save. Then reopen or Save As. | Refusal for conflicting visual or marquee file change; external file preserved. Reopen or Save As to a new name. | |
| C05 | Drop network briefly during live edit, observe expiry, reconnect, Resend; restart OBS. | No frozen rehearsal after lease, correct latest draft and current-media recovery. | |
| C06 | Close Studio on design PC, reboot/restart streaming OBS and verify real triggers if possible. | Exported timer/graphics/notifications continue without Studio. | |

## Session D — large-source matrix (split over sessions; 35–60 minutes)

Use the **Overlay-Studio-QA-Fixtures** artifact from the exact run. Each HTML is a self-contained editable synthetic design with layered image assets; record actual file bytes, not only the approximate filename. No real user artwork is needed. For each file, open in Studio, add/update a test Browser source, verify first frame. Enable Live sync, move one image and replace a small image; verify visible change, stop, reload, close Studio and cold-restart OBS. Repeat on LAN with synchronized exported files and explicit remote refresh. Record a transfer/visible-load time if practical. Verify transparency over a solid background; test real masked video and text separately in Session F. A WebSocket acknowledgement is not a visible success.

| Size | Actual bytes | Local load / edit / stop / cold | LAN load / edit / stop / cold | Time and notes |
| --- | --- | --- | --- | --- |
| 1 MiB | | | | |
| 2 MiB | | | | |
| 5 MiB | | | | |
| 10 MiB | | | | |
| 25 MiB | | | | |
| 50 MiB | | | | |
| 100 MiB | | | | |

If a size fails, identify which phase, whether Studio/OBS crashed or timed out, and lower size that last worked. Do not retry repeatedly while resources are exhausted. Local simulated transfers and Windows Electron cold-render tests are already automated; this is the missing physical OBS/LAN evidence.

## Session E — installation, persistence and recovery (20–35 minutes)

| ID | Do this | Expected | Result and notes |
| --- | --- | --- | --- |
| E01 | Upgrade from existing installation with backup; review Settings update indicator, What's New and build number. | Same installation identity, saved settings and media, correct notes. | |
| E02 | Open via menu, Ctrl+O, toolbar; cancel 3 times, reopen, navigate Settings/What's New and repeat. | One native dialog at a time; no invisible picker. Open from Project folder and verify Save updates its existing source, not a new path. | |
| E03 | Change inspector value then Save without losing focus. Cancel Save As; choose another file; attempt overwriting unrelated HTML. | Latest value saved, cancellation leaves work intact, unrelated file protected. | |
| E04 | New/Open/workspace switch with dirty draft; try cancel, discard and Save separately. | Correct prompt, no stale selection or accidental lost draft. | |
| E05 | Enable local recovery on throwaway project; forced close with unsaved work; restart and recover or decline. | Recovery separate from exported HTML, restored draft correct, decline does not overwrite published source. | |
| E06 | Portable project with linked scenes/alerts and optional My assets. Restore in clean test profile, selective import, try damaged backup. | Explicit target/font hints and asset review; valid restores, corrupted refused without changing current project. | |
| E07 | If safe on a spare profile/VM, clean install, uninstall/reinstall and approved channel update/rollback to compatible copy. | Settings and profile behavior as expected, safe close prompt, no unexpected loss. Do not switch production Dev/Main to test this; record skipped if unsafe. | |

Current Nightly acquisition/updater still uses GitHub Actions artifacts/authenticated CLI; account-free installation/channel switching is Issue #2, not an acceptance requirement for this build.

## Session F — editor and output (30–45 minutes, split as needed)

| ID | Do this | Expected | Result and notes |
| --- | --- | --- | --- |
| F01 | Design Studio, thumbnail, event and layered ad: drag selected text/arrow from transparent corner, resize, rotate with Shift, anchor multi-selection, undo/redo; toggle Lock view and layer lock. | Visible handles and bounds correct. Layer lock blocks movement, not text/appearance. View lock does not lock artwork. | |
| F02 | Nested group, hidden child, locked sibling; Group tree move, stack raise/lower, rename F2/double-click, copy/paste, undo. | Hierarchy/order preserved, lock respected; canceled drag adds no edit. | |
| F03 | Narrow/fullscreen and alternate display scaling, fit/zoom/pan, grid and all backdrops; properties while Save/picker busy. | No clipped critical controls, grid behind artwork, inspector re-enabled afterward. | |
| F04 | Arched title (79°, 351%/247% stretch), shorten to one letter, path text reverse, text change and font change; neon/light sweep across edges, fire on text, electric on arrow, glow on transparent PNG. | Bounds and effect placement follow geometry; no clipped edge or rectangular halo. | |
| F05 | Draw three overlapping strokes, a disconnected stroke and dot without reselecting Draw; change stroke width/color, Esc mid-stroke, Select for handles, undo/redo and Save/reopen in Design Studio and Alerts. Also inspect path/points/handles, masks and Retouch/erase/restore. | No bounding box interrupts drawing, independent stroke settings, correct mask/alpha; use F05b for complete drawing-layer acceptance. | |
| F05a | Pick a one-pixel stroke over a flat image/shape by clicking 3–4 screen pixels from the curve at Fit/100%/150%; click well inside the empty path bounding box but far from its line, rotate it and move by near-stroke drag, undo, hide and lock. | Near curve selects stroke, empty interior reaches underlying artwork, invisible hit geometry does not change artwork/output, hidden path cannot be picked and lock blocks movement. | |
| F05b (#6) | Make an entire 20-stroke doodle (crossing/disconnected strokes, dots, different width/color) on one drawing layer. Explicitly make a second drawing layer. Edit/undo individual stroke; hide, move, lock and animate whole first layer. Save/reopen and test layers in Design Studio, Ads, Alerts, OBS. | ONE actual top-level drawing layer for all 20 strokes, second only on request, no accidental joins/flattening, preserve layer/stroke data and published pixels. Old individual paths remain editable; no automatic grouping. Verify transformed layer can accept ink without moving existing strokes; change and erase individual strokes, undo, copy/paste and compare PNG/clip plus live sync. Also shrink drawing, erase a large stroke leaving only a dot; check undo. Nightly 83 native drawing/video/alpha/Live sync proof passed; local 300-stroke/multiple scales and follow-up link budget proofs passed. Exact latest build and physical QA pending. | |
| F06 | Open Animation timeline on a design with static and animated layers; create 0s and 2s poses with ease-out, scrub and check displayed pose; switch tracks, drag last marker later, cancel another drag, undo/redo, record pose while scrubbed, step at 24/60 fps and loop a preview range. Save/reopen; repeat in Alerts/Ads. | Ruler, tracks and pose controls align, numeric values match artwork, lock prevents edits but allows seek; last pose can move later; range and padded timeline do not alter exported playback. | |
| F07 | Timer standalone, two on Starting soon and one in alert; duration/target deadline/zero state, seek and run OBS. | Correct zero and visibility, independent timers, no reset from live edit. | |
| F08 | Three linked scene copies, edit original text/style/component part, override one locally, move separately, break/repair link, undo, backup/reopen. | Inheritance and local override independent; no cross-event ID confusion. | |
| F09 | Batch import PNG/GIF/MP4 plus malformed or mislabeled file; cancel; supported SVG as editable and raster, ORA and layered PSD (including the maintainer’s sample): choose separate pixel layers, then merged appearance; corrupt PSD shows explanation; cancel. | Atomic batch, correct layers/hierarchy/offsets/visibility; PSD warnings explain rasterized live text/styles and saved merged appearance; corrupt or cancelled file does not replace draft. | |
| F10 | Export transparent PNG/WebP, editable HTML; short clip using installed FFmpeg if available; compare with preview and OBS over color. | Correct alpha, geometry, effects and timing; no editor grid or background. | |
| F11 | Media-heavy design, several edits/undo/redo then switch designs; observe CPU/GPU/memory and responsiveness. | No crash, unbounded obvious growth or lingering playback. | |
| F12 | Review distinct presets (camera, chat, intro/BRB/end, alerts), custom dimensions and export; linked marquee copy/cancel. | Usable presets, consistent positioning, no regression of existing paired settings. | |

## P0 exit regression — Issue #7 (Nightly 82 native CI passed; physical QA pending)

Open PSD in separate-pixel and merged modes. Edit, click Finish editing, then Discard and Exit. Verify actual exit and unchanged source. Repeat for saved/reopened/new HTML, thumbnails, SVG/ORA, layered Ads/Alerts, linked marquee, parked/inactive dirty scene; exercise native X, Save and Exit, Cancel, save cancellation/failure and busy dialogs. The reported PSD no-op was reproduced and fixed locally; verify actual exit and preserved files on the exact candidate.

## Installation integrity — Issue #8

On an unmodified Windows install from the exact successful Nightly, click Verify Install Now; record exact logical version, official and installed SHA-256, result and file count. Check for Updates must not change verification status or trigger hashing; Verify Install must not check/download an update. On a spare test installation only, validate mismatch by modifying a harmless packaged resource; restore clean copy before use. Missing/expired GitHub manifest and unavailable GitHub authentication must fail safely, not report a match. Never modify the production installation. Account-free distribution/verification and feedback remain Issue #2.

## Video playback continuity (T07)

Use a longer visible video with distinctive time progression. While editing another layer or moving the video in Live sync, watch both Studio and actual OBS: video must not jump back to the beginning on each edit. Replace the clip, switch event/session, click Stop and replay; each must use the correct source/clock, not carry the wrong video across. Use the updated exported HTML/receiver. Confirm animation and audio-independent timing separately.

## Update/restart close guard

On a spare Windows install, cancel an open/import, update and graphics restart while an unsaved draft is open. Save cancellation must preserve edits; a late new edit or file operation must veto close without losing other previews. Complete an update and a graphics restart with clean documents only, verify Settings and the expected version. Do not test against actual streaming sources.

## Reporting and stop/resume record

- Last finished session/ID: __________
- First failed ID: __________
- Next activity: __________
- Number P / F / S / N/A: __________
- Blocker fixed in new verified build: __________ (repeat affected section and core P0 smoke; don't silently transfer pass status to changed behavior)

Report the failed ID and exact build, Windows and OBS/browser plugin versions, target type (matching file/receiver; local/LAN), reproduction steps, expected/actual output, and optional sanitized screenshot or short diagnostic extract. Remove passwords, access tokens, OAuth information, personal paths, names and private artwork. Attach a minimal synthetic design if needed, not a live project. For now, keep notes locally or use Issue #1; the in-app report feature is deferred.

The automated inventory and earlier QA.md contain remaining detailed technical acceptance. Do not mark the project release-ready just because this list is shorter: skipped hardware, external format or real event cases must be noted and explicitly accepted. Maintainer approval is required before development resumes or Dev/Main promotion.
