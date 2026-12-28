# Native presentation transport — isolated B04 proof

**Status: experimental, not an installed OBS source, not included in any installer.** This is a tested checkpoint, not a replacement for Live sync. It removes the exported file from the experimental live data path. The test renders the existing canonical Studio model directly in a clean in-memory Chromium surface, samples transparent pixels, and sends losslessly compressed RGBA frames to a C++ process via TCP loopback. It separately opens a normal HTML export to verify the saved output is still independent. No changes to current Studio/OBS connections, project saves, installed channels, or user files.

## Reproduce

Linux: C++17 compiler, zlib development headers, Python 3. Protocol-only checks run before the Nightly package.

```sh
g++ -std=c++17 -O2 -Wall -Wextra -Wpedantic -Werror experiments/presentation/receiver.cpp -lz -o /tmp/presentation-receiver
python3 experiments/presentation/proof.py --protocol-only --receiver /tmp/presentation-receiver
```

Full independent browser proof additionally needs Chromium, Python Pillow and Playwright, and FFmpeg (for a synthetic test-pattern WebM). Only trusted local Studio scripts are loaded; the browser sample contains no personal projects or credentials. Run using an explicit Chromium binary:

```sh
python3 experiments/presentation/proof.py --chromium /path/to/chromium --receiver /tmp/presentation-receiver
```

The C++ executable is designed for a loopback-only proof; a Windows Winsock implementation is provided but not Windows-compiled or verified yet. There is **no OBS SDK in this environment**. The C++ receiver is a native process, not an OBS plugin. The existing app package contains neither it nor the proof sender.

## Evidence (local Linux, 2026-12-22)

- Native receiver accepts complete exact RGBA8 pixels; verifies dimensions, strict sequence, decompressed length, all compressed bytes consumed, CRC; refuses truncated, malformed, duplicate-sequence and corrupted frames with no delivered frame. A new connection resets state; dimensions can change on a valid complete frame.
- Real canonical Studio renderer, 1920×1080: opaque red rectangle at original canvas coordinates, moved to its new X position with old pixels transparent, a separate 50%-alpha green rectangle retained, transparent margins, decoded WebM video changes and stays the same element through unrelated edit. Independently generated HTML shows the static positions and alpha. Frames were transmitted only after capture; published HTML was never sent over the wire.
- Two runs: 123.2 KiB mean compressed frame for the synthetic layered artwork plus 320×180 video; **18.13–20.42 ms** mean for level-1 zlib compression, loopback send, C++ inflate and full CRC response. At 60 fps that sample would use approximately 60.6 Mbit/s (calculated payload rate only). The three screenshot captures averaged 150–156 ms; Playwright screenshot is a verification instrument, not a production frame pump.
- Deliberate incompressible 1080p RGBA stress: 8102.5 KiB per frame and 218 ms mean compress/send/decode, about 3.98 Gbit/s at 60 fps. Neither case proves sustained 60 fps, actual LAN transfer, OBS compositing or hardware performance. Full lossless frames are a fallback/proof, **not** the selected production codec.
- No real OBS, native Electron paint callback, shared GPU texture, actual LAN or installed plugin exercised. No format or playback semantics changed.

## Minimal experimental frame format (not a public protocol)

All integer header fields are unsigned 32-bit big-endian. Header is 24 bytes: magic OSP1, width, height, positive strictly increasing sequence, compressed byte count, CRC32 of the full uncompressed row-major straight RGBA8 image. Payload is one zlib stream of exactly width × height × 4 bytes. Dimensions are independently bounded to 3840 × 2160, payload capped by zlib's compression bound, read timeout, no delivery until complete validation. CRC is **not authentication**. The test peer binds and connects to loopback only. Do not expose the proof to LAN or untrusted input. No audio, negotiation, encryption, peer discovery, delta packets, session handoff or stale-source management yet.

## Next work (do not widen scope before this)

1. Use canonical model projection in a dedicated, isolated Electron offscreen window with transparent output. Drive changes from draft state, not saved paths. Verify playback/timer/animation continuity and the preview crop on actual Electron paint callbacks (not screenshot loops). Investigate GPU texture sharing on one PC.
2. Build an actual OBS input source using libobs SDK, raw video source/texture rendering and exact alpha convention; verify unload/reconnect and source dimensions/identity, safe local connection and missing frame behavior. Feed the verified frame boundary, not HTML. Do not claim alpha correctness in OBS until measured. Prefer an existing maintained pixel transport/codec where suitable and license-compatible, rather than inventing general video encoding. Compare dirty rectangles/tiles (real paint damage), full refresh, compressed media-heavy frames and shared-memory/texture paths; prefer newest frame, bounded queues and no slow-client backlog.
3. Cross-PC prototype only after authenticated peer pairing, encrypted transport, bounds/rate limits and reconnect recovery; measure actual LAN 30/60 fps, jitter, transparency, latency, bandwidth, CPU/GPU. A complete reference frame and explicit session identity are required after reconnect. The output is bound to document/canvas dimensions, not OBS source names or any file export.
4. Preserve independent browser-source publish/save/drag-and-drop/real-event execution. Do not let Save/Save As/open change the native source identity or transform; decide and verify explicit safe handoff to last published output on Stop/Studio shutdown, no duplicate overlay and no frozen preview masquerading as broadcast. Keep the existing Live sync until the replacement passes the full physical gates.
5. Update all mapped tests together with behavior changes: canonical capture, wire, native receiver, release packaging, OBS hardware/manual checklist. This proof adds automated protocol checks; full browser proof is repeatable but not yet part of CI.

Upstream interfaces: [Electron offscreen rendering](https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering/), [OBS source API](https://docs.obsproject.com/reference-sources) (asynchronous raw video uses `OBS_SOURCE_ASYNC_VIDEO` and `obs_source_output_video`), [OBS graphics API](https://docs.obsproject.com/reference-libobs-graphics-graphics). These APIs support the candidate direction; no upstream implementation copied.


## Electron offscreen follow-up (2026-12-28 candidate)

Logical Nightly 86 passed native protocol and Windows packaging. This next isolated proof uses the actual Electron `paint` callback instead of screenshot polling and shares the existing canonical renderer. The code is deliberately outside the installed application's file list.

With Node 24, project dependencies installed, and a supported native desktop/display environment:

```sh
node experiments/presentation/frame-test.cjs
node experiments/presentation/frame-test.cjs --receiver /tmp/presentation-receiver
npx --no-install electron experiments/presentation/offscreen.cjs
```

The pure bitmap checks and cross-language Node packet / native C++ receiver checks passed locally. The Electron script is a Windows Nightly pre-package gate, with an explicit PASS marker as well as exit status. Actual Electron 45.7.0 software paint passed twice locally on Linux; exact Windows CI remains pending. It checks 1920×1080 full-canvas red/blue/translucent and transparent pixels, explicit calibration of native RGBA/BGRA and alpha convention (never assumes host endianness), real synthetic two-color VP8 decode and retained video element/time, timer origin across unrelated draft edits, full-frame checksum, and bounded newest-frame handoff during autonomous paint. It separately reads last-published and newly exported HTML in isolated surfaces and confirms the latter continues independently when the mirror closes. The synthetic clip is reproducible with FFmpeg: concatenate 1s blue and 1s red 32×32 10 fps solid-color inputs, encode muted VP8 (`libvpx`), base64 the WebM. No screenshot calls in the mirror and no credentials, network or personal assets.

Local two-run evidence: 54–56 callbacks during a one-second animation, 4.40–5.31 ms mean bitmap acquisition, 3.4–3.5% mean reported damage, 53–55 stale pending frames overwritten. Three converted and compressed full frames plus inflate/checks took 176.7–245.9 ms total, wire 54,607–55,159 bytes. Local headless Linux required an explicit 1920×1080 virtual screen size; a display-limited launch failed safely after adding the window lifecycle guard. The observed paint count/copy times and dirty area are only software-renderer measurements, not end-to-end sustained 60 fps, GPU texture, network or OBS evidence. The pending slot owns a complete bitmap; dirty rectangles are diagnostic only because an overwritten frame can contain updates the consumer never saw. Production delta transport will need acknowledged/full-reference recovery. The existing proof receiver still validates OSP1 payloads; adding a true libobs adapter and Windows/Linux plugin build is the next independent step after actual paint validation. The installed app, Live Sync, Save, export, actual event FIFO and updater are unchanged; isolated HTML closure is not a native OBS Stop/fallback handoff.

**Logical Nightly 87 retry:** the first Windows candidate correctly failed because its hidden native window was clamped to 1024×720. On Linux, the preceding script reproduced the exact mismatch on a 1024×720 virtual screen; explicit document-size window constraints and content size correction passed all unchanged 1920×1080 pixel/alpha/video/export assertions (51 paint callbacks in one second, 5.15 ms mean bitmap acquisition). Strict frame-size refusal remains. Windows retry pending; this is not a workaround that stretches a clipped image.
