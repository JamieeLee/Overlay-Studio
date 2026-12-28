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

## Native libobs receiver and transport experiments — logical Nightly 88 candidate

The previous exact Nightly 87 passed [Windows raw attempt 92](https://github.com/JamieeLee/Overlay-Studio/actions/runs/52380811316); actual 1080p Electron paint and all four artifacts succeeded. This candidate deliberately stays outside Studio's package file list. Nothing in existing Live Sync, saved HTML, OBS scene configuration, updater, or event behavior is replaced.

### Actual native source

`obs-source.cpp` implements a registered libobs input (`overlay_studio_native_mirror_experiment`, displayed as **Overlay Studio Native Mirror (Experimental)**). This is a native dynamically loaded module, not a browser source or a mock OBS header. Each configured source starts an independent loopback TCP client; port 0 disables it. It accepts complete OSP1 straight RGBA frames only at its configured canvas width/height (1920×1080 by default). It uploads a new frame once to a dynamic RGBA texture on the graphics thread, explicitly blends straight-alpha RGB and preserves the caller's graphics state. Network/decompression is off-thread, with an immutable single latest-frame mailbox, a three-second absolute frame deadline and bounded reconnect/cancellation. Invalid payload, mismatched canvas, timeout and disconnect clear output; reconnect starts fresh sequence numbering. No LAN connection or automatic pairing is possible in this module.

The isolated code was compiled locally against genuine Debian libobs 30.2.3 development/runtime packages (version string 30.2.3.1-3), extracted to a temporary directory from signed apt packages without system installation. Native CLI wire tests and the source worker/lifecycle fixture passed. Local policy prohibits Unix-domain sockets, so Xvfb and actual libobs graphics startup could not be used here. The Linux CI job installs the genuine SDK and uses Mesa/Xvfb to load the actual module into libobs, restage source pixels (including transparency and alpha compositing over blue), test independent sources, newest frames, invalid data, reconnect, idle expiry, port change and release. CI must pass before Windows packaging. The Windows OBS SDK build and actual OBS desktop/scene use remain outstanding even if the Linux libobs smoke passes.

Build in an SDK environment with matching libobs, zlib and CMake (do not use a guessed OBS DLL or package an unverified ABI):

```sh
cmake -S experiments/presentation -B /tmp/overlay-native -DCMAKE_BUILD_TYPE=Release
cmake --build /tmp/overlay-native --config Release
xvfb-run -a /tmp/overlay-native/obs-smoke /tmp/overlay-native/overlay-studio-native-mirror.so libobs-opengl.so.1
```

Windows users can configure the standalone CMake target with the matching official OBS SDK and zlib CMake prefixes, but this has not yet been built/loaded on Windows. No binary is distributed or installed. Original experiment source stays MIT; distribution of a module linked to GPL libobs must satisfy upstream licensing and corresponding-source obligations separately from the Studio application.

For an isolated manual demonstration with a **matching locally built module**, load the module in a disposable OBS test installation, create the native mirror source at 1920×1080 and port 19987, and start the synthetic canonical-renderer producer with dependencies installed:

```sh
npx --no-install electron experiments/presentation/mirror-demo.cjs 19987
```

It binds only 127.0.0.1, accepts one consumer, calibrates the native bitmap, retains the latest paint and at most one in-flight OSP1 packet, and sends at a conservative 10 Hz. Ctrl+C closes the demo; disconnect/timeout clears the native source. It does not read or change a user's artwork, saved HTML, scenes, credentials or settings. The demo requires a native display and remains a manual experiment.

### Efficient LAN candidate (not production LAN)

`delta.cjs` compares complete frames against the last acknowledged exact reference, never the last paint callback. OSD1 uses 64×64 tiles, a canonical bitmap, one bounded zlib stream, full-image CRC, strict sequence/base/canvas validation and full refresh when no compatible reference exists or more than 60% of raw bytes are changed. Missing/wrong base, stale sequence, truncated/trailing zlib data, corruption and oversized output are rejected; odd edge tiles and reconnect are tested. TLS proof uses Node's real TLS 1.3 with separate ephemeral server/client certificates and mutual certificate verification, length-bounded records and exact per-frame acknowledgments on **127.0.0.1 only**, rejects an untrusted client and starts fresh on reconnect. Certificates are synthetic and removed; trusted user pairing, key lifecycle, physical LAN, rate limits, native OSD1 decoding and production authentication remain open.

Local 12-frame 1080p fixtures (excluding initial reference, exact bytes reconstructed):

| Synthetic work | Full OSD1 bytes | Delta bytes | Full encode ms | Delta encode ms | Delta decode ms |
|---|---:|---:|---:|---:|---:|
| Transparent overlay, small moving artwork | 440,629 | 11,647 | 85.3 | 71.4 | 105.7 |
| Static high-entropy background, small moving artwork | 98,850,142 | 711,587 | 2167.1 | 85.3 | 39.5 |

The texture fixture is synthetic; a changing media-heavy frame can force full refresh and approach raw bandwidth. Times include codec work only and are not measured physical LAN, live video, total latency or sustained FPS. Do not select a production codec solely from these numbers.

### Shared GPU texture candidate

`shared-texture.cjs` requests Electron's experimental ARGB shared texture on actual Windows paint events. It validates metadata and retains each texture until an external D3D11 child (`texture-probe.cpp`) closes, duplicates the process-local NT handle with explicit process ownership, enumerates compatible adapter devices and attempts static red/blue/transparent pixel readback. Every texture is released, including unsupported metadata/failed imports; raw handle values are never logged or saved. A hosted machine may return explicit UNAVAILABLE, not a false PASS. The required Windows compile and diagnostic are separate from the software-paint gate.

This is an accelerated capability test, not zero-copy OBS integration. Electron's RGBA/BGRA NT handles lack a keyed mutex; OBS's legacy shared-texture handle API is not interchangeable with an NT handle. Never guess a mutex key or hand a process-local handle to OBS. Next prove an explicit GPU synchronization/lifetime strategy, actual same-adapter OBS import, alpha/color-space correctness, multiple live frames and fallback on physical Windows hardware. No hardware success is claimed pending CI/physical evidence.

Upstream: [OBS source API](https://docs.obsproject.com/reference-sources), [OBS graphics API](https://docs.obsproject.com/reference-libobs-graphics-graphics), [Electron offscreen rendering](https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering/), [Electron shared texture handle](https://www.electronjs.org/docs/latest/api/structures/shared-texture-handle). Original experimental code, no upstream implementation copied.

**Exact raw attempt 95 evidence:** [run 52387299837](https://github.com/JamieeLee/Overlay-Studio/actions/runs/52387299837), native libobs job 162042689050, OBS 32.1.0 with Mesa llvmpipe: all actual staged color, transparent/opaque alpha, independent source, newest sequence, corrupt/wrong-canvas clearing, EOF, idle, port-off and same-source port change checks passed, both sources destroyed before shutdown. Windows software paint and D3D11 helper compiled; accelerated Chromium exited code 3 before JS (explicit fatal GPU process unusable). This is host GPU unavailability, not a successful shared texture. The wrapper preserves logs and recognizes only that exact failure signature; unrelated errors/missing markers still fail. No installer from that attempt; retry logical 88.
