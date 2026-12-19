# Nightly handoff

Nightlies 49 and 50 passed Windows packaging and automated tests. The next pass covers rendered effect boundaries and independent countdown layers. Run the complete desktop suite and check the exact artifact before reporting availability. The follow-up covers group anchors and snapping, long lists, layer order at stack limits and File menu routing. The first pass covers transformed text bounds, batch imports, separate media and design folders, and pausing Live sync during reconnect. Physical input, high DPI, native dialogs and live OBS remain open in QA.md.

The 1.3.0 release candidate carries the application code from Nightly 48. The maintainer approved promotion to Dev and Main before completing manual QA. Identify the current build from the successful GitHub Actions run for the exact nightly HEAD. Failed and cancelled builds are unavailable.

1. Read AGENTS.md, DEVELOPMENT.md, ARCHITECTURE.md and QA.md. Check git status, current branch and latest workflow before editing.
2. The editor pass covers file management, viewport interaction, backdrops, effect placement, keyframes and OBS quick controls. Verify all rows in QA.md. Preserve pending feedback across builds.
3. Check native file picker responsiveness, live OBS and display scaling first. Consecutive group members with the same effects share a silhouette. Interleaved members and differing stacks render independently to preserve z-order. SVG imports become pixels.
4. Preserve user work and branch history. Run python tools/build.py, npm test, python tests/nightly-notes.py and desktop syntax checks. Check Windows Electron tests and installer artifacts on the same commit.
5. Keep the separate DEFCON audit pending maintainer review. Verify release workflow results before reporting publication. At a development pause record unfinished work and verification status here.
