# Development and testing

This guide is for contributors working on Ad Overlay Studio. For installation, Twitch authorization, overlay design and OBS setup, see the [user guide](README.md).

## Requirements

- Node.js 24 and npm
- Python 3.12
- Windows x64 for desktop installer packaging

## Run from source

```sh
npm install
python tools/build.py
npm start
```

## Test changes

```sh
npm test
python tests/nightly-notes.py
```

See [test instructions](tests/README.txt). Automated tests use simulated environments; validate real Twitch authorization, OBS source installation, scene transitions and browser file permissions separately.

## Package locally

```sh
npm run dist
```

This builds the Windows installer locally without publishing a GitHub release. The generated OBS HTML runtime remains part of the desktop application.

## Build channels

| Channel | How to obtain a build |
| --- | --- |
| Stable | Download from [Releases](https://github.com/JamieeLee/Twitch-Ad-Overlay/releases/latest). |
| Development (PTR) | Download an available PTR prerelease from [Releases](https://github.com/JamieeLee/Twitch-Ad-Overlay/releases). |
| Nightly | Open [Actions](https://github.com/JamieeLee/Twitch-Ad-Overlay/actions), select Nightly artifact build, and download an artifact from a successful nightly run. Sign in to GitHub if required. |

The nightly workflow runs on pushes to nightly. Dev/PTR packaging requires manual dispatch with approval on dev; a dev push does not publish a build. Stable packaging runs on a VERSION change on main or an explicit manual dispatch. Nightly installer and installation-manifest artifacts expire after seven days. PTR releases are subject to the repository's retention policy. Stable releases and Git tags are retained.

## Install and update nightly

Extract the downloaded nightly artifact and run Ad_Overlay_Studio_Nightly_Setup.exe. Unified Nightly uses the same installation and application profile as Release and PTR. Use a separate test copy of your marquee to avoid modifying a production OBS source. For migration from the old separate Nightly installation, see the user guide; do not install the unified build into the old Nightly folder.

To enable nightly desktop updates, choose Nightly (advanced) in Preferences → Updates. Studio can offer to install GitHub CLI with WinGet, or install and authenticate it manually:

```powershell
winget install --id GitHub.cli --exact
gh auth login
```

Restart Studio, check for updates, and explicitly download and install the desired nightly update. Studio uses the authenticated CLI to retrieve artifacts and verifies the installer against the build manifest.

## Source layout

| Path | Purpose |
| --- | --- |
| Setup.html | Electron editor interface |
| css/ | Editor and overlay styles |
| js/ | Editor modules and generated bundle |
| src/ | OBS source template and runtime |
| desktop/ | Electron application and updater |
| tools/ | Bundle generation and packaging |
| tests/ | Automated regression tests |

After editing runtime source or release notes, run `python tools/build.py` to regenerate derived files. Do not edit generated bundles by hand. Maintain concise user-facing changes in `CHANGELOG.md`; Nightly notes are generated from changelog additions or explicit `Nightly-Note:` commit trailers. Do not include private data or conversational commentary in commit messages or release notes.

## Release verification

Before promotion, verify the full regression suite, generated files, Windows packaging and installer integrity. Build the PTR candidate before promoting to stable. Do not republish or overwrite an existing release tag.

Windows smoke-test checklist:

- Install or update from the previous desktop build; confirm the linked marquee, saved design, OBS connection settings and Twitch pairing are preserved.
- Switch from Nightly to the new PTR and verify the offered version, SHA-512 installer checksum, compact installation progress and automatic relaunch. Check that the installed version matches the target and that Verify installation reports matching SHA-256 summaries against the official manifest.
- Confirm saved project edits and exit prompts, refresh the existing OBS source and exercise timed, endless and live preview tests. Verify an actual Twitch ad and scene continuity when available.
- Verify graphics diagnostics and safe graphics recovery. Record hardware not tested rather than treating automated coverage as physical validation.
- After the stable release is published, test the PTR-to-Release transition and confirm its installer, manifest and release notes are present.

The installer is unsigned. File-integrity checks are not a substitute for code signing or malware scanning. The build manifest covers packaged files, not every possible file added to the installation directory. Automated tests do not replace native application testing.
