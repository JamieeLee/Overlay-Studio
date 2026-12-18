# Nightly handoff

The last baseline before this editor pass was Nightly 45. Identify the current build from the successful GitHub Actions run for the exact nightly HEAD. Failed and cancelled builds are unavailable.

1. Read AGENTS.md, DEVELOPMENT.md, ARCHITECTURE.md and QA.md. Check git status, current branch and latest workflow before editing.
2. The editor pass covers file management, viewport interaction, backdrops, effect placement, keyframes and OBS quick controls. Verify all rows in QA.md. Preserve pending feedback across builds.
3. Check native file picker responsiveness, live OBS and display scaling first. Consecutive group members with the same effects share a silhouette. Interleaved members and differing stacks render independently to preserve z-order. SVG imports become pixels.
4. Preserve user work and branch history. Run python tools/build.py, npm test, python tests/nightly-notes.py and desktop syntax checks. Check Windows Electron tests and installer artifacts on the same commit.
5. Keep the separate DEFCON audit and promotion pending maintainer review. At a development pause record unfinished work and verification status here.
