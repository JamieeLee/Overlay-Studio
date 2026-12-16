# Changelog

Notable user-facing changes are recorded here. Published versions are retained in chronological order, newest first.

## Unreleased

### Desktop experience
- Redesign the editor around a docked live canvas, typography toolbar, responsive properties inspector and material library.
- Consolidate setup, file management, OBS connection, authorization and source installation under Connect.
- Add native menus, adjustable interface scaling, remembered window placement, independent canvas zoom (5–400%), adaptive Fit, exact 16:9 Fit and canvas panning.
- Improve save and discard controls, unsaved-edit confirmation, connection indicators, contextual help and fullscreen clock.
- Refresh application branding and the Windows update progress window.

### Overlay design
- Add nine screen positions, stationary and continuous scrolling modes, vertical text, mirrored placements and configurable edge padding.
- Add independent or synchronized entrance and exit transitions.
- Expand the material library with animated metallic, neon, ocean, frost, molten, carbon and Bubblegum effects.
- Support installed font families and embed the redistributable Coiny font in exported overlays.
- Improve preview scaling, text readability and animation continuity.

### OBS integration
- Add Live sync for continuous OBS previews and temporary Showcase playback in both Studio and OBS, without modifying the saved design.
- Support timed, full-pass and endless tests, with real Twitch ads taking priority.
- Scope tests to the linked marquee, preserve their target when stopping and distinguish connection failures from rejected test requests.
- Check the OBS WebSocket connection periodically while Studio is open.
- Improve renderer upgrade detection and refresh matching OBS sources after saving updated runtime code.

### Installation and updates
- Distribute Studio as a Windows desktop application while retaining compatibility with existing generated OBS HTML and Twitch pairings.
- Unify Release, PTR and Nightly channels under one application identity. Nightly is an advanced opt-in requiring authenticated GitHub CLI, with optional WinGet installation.
- Check for updates automatically, revalidate GitHub update listings to reduce stale results, show bundled release notes, download installers on request and relaunch Studio after installation.
- Validate installer manifests and selected channel versions, replace superseded staged updates and verify the selected installer again before closing Studio.
- Display target update versions and verified installer hashes; offer on-demand installed-file SHA-256 comparison against official build manifests.
- Preserve project files, pairing information and application settings during updates; protect unsaved edits and unrelated HTML files.
- Document migration from the standalone HTML editor and legacy separate Nightly client.

### Graphics and stability
- Add Studio-only graphics backend preferences, diagnostics and startup recovery. Automatic prefers ANGLE Vulkan on a single detected NVIDIA GeForce RTX 40- or 50-series adapter on Windows; other configurations retain Chromium's automatic selection.
- Offer manual Direct3D 11, experimental Direct3D 11-on-12 and Vulkan, and software rendering; explain active GPU, CPU fallback and mixed rendering in plain-language diagnostics, with vendor-colored GPU identification.
- Preserve live design changes when OBS requests overlap and improve consistency between the editor preview and exported overlay.

## 1.1.0 — Desktop 1.0 REL / HTML 1.1.0 — 2026-12-15

### Added
- Windows desktop edition with installer, application window and shortcuts.
- Desktop update notifications, download progress and in-place installation.
- Release and Development (PTR) update channels.
- Offline What's New dialog accessible from the version number.
- Automatic creation and linking of new marquee files.
- Support for designing and testing overlays before Twitch authorization.
- Marquee placement, direction, edge padding, live OBS design updates and endless tests.

### Changed
- Consolidated navigation into Connect, Design and Add to OBS.
- Integrated OBS testing into the Design workspace.
- Improved desktop button styling, responsive layout and update controls.
- Simplified existing marquee import and file recovery.
- Standardized the default OBS source name to Twitch Ad Marquee.
- Collapsed pending authorization instructions while retaining access to approval.

### Fixed
- Preserved channel name capitalization across Studio, previews and OBS.
- Preserved existing Twitch pairing when importing marquee files.
- Preserved custom OBS source names and saved filenames during source naming correction.

## 1.0.1 — 2026-12-15 (HTML)

### Added
- Create, save, install and test overlays without Twitch authorization.
- Automatic first-time marquee creation and existing-file import.
- Connect Twitch to an existing unpaired source without replacing it.

### Fixed
- Keep unpaired overlays transparent between tests without requesting authorization or connecting to EventSub.
- Preserve filenames and designs when connecting Twitch later.

## 1.0 — 2026-12-15

### Added
- Dedicated Connect, Design, Add to OBS and Test in OBS workspaces.
- Remembered source files and folders, in-place saving, auto-save and unsaved-change protection.
- Drag-and-drop OBS installation with manual Browser Source fallback.
- Persistent OBS WebSocket settings, timed tests, full-pass testing and pop-out previews.
- Custom CSS, theme import/export and message-variable controls.

### Changed
- Improved preset readability and molten effects.
- Improved editor layout and modularized the overlay runtime.

### Fixed
- Preserve Twitch pairing during upgrades and support reauthorization in place.
- Retain ad deadlines and scroll position during source recovery.
- Honor configured full-pass duration.
