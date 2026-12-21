# Repository instructions

- Resume from EDITOR-ROADMAP.md continuation and HANDOFF.md. Record priority, dependency, implementation path, acceptance evidence, gaps and next action per ID. Preserve upstream trace and physical gates.
## Development workflow
- Review EDITOR-ROADMAP.md before implementation. Preserve the full matrix and update the affected IDs with real test evidence and outstanding limitations.
- Make changes on `nightly` unless the maintainer explicitly approves another branch.
- Do not merge, force-push, publish releases, change release tags or dispatch PTR/stable publishing workflows without explicit authorization.
- Keep changes focused. Preserve existing user work, pairing credentials, OBS source paths, configuration and installation identity.
- Keep Studio independent of OBS runtime execution. No background helper is required for normal ad detection.
- Prefer clear, consistent controls and meaningful status messages. Avoid unnecessary permanent controls, hidden interaction requirements and unrelated feature changes.

## Verification
- Run `python tools/build.py`, `npm test` and syntax checks for desktop modules. Commit regenerated bundles when inputs change.
- Add regression coverage for behavioral changes, particularly saving, updates, graphics recovery and OBS test targeting. Maintain tests/coverage-manifest.json and append a relevant tests/change-coverage.json record with changed mapped tests (or a documented maintenance justification). Verify the prior-commit coverage gate. Green tests are not physical signoff.
- During Issue #1 stabilization, follow DEFCON-AUDIT.md and QA-STABILIZATION.md; do not expand functionality or promote without maintainer approval.
- Verify CI against the exact commit. Distinguish automated checks, native Windows packaging and actual hardware/OBS testing.
- Treat a failed or cancelled build as unavailable. Do not claim verification that has not occurred.
- Before promotion, reconcile branch divergence and preserve published history; review the complete update and migration path.

## Documentation
- Use professional, factual commit subjects and user-facing release notes. Group related refinements instead of recording every intermediate iteration.
- Keep README focused on installation, usage, updates and troubleshooting. Keep contributor instructions in DEVELOPMENT.md and this file.
- Use `Nightly-Note:` trailers for curated build-specific notes when changelog consolidation would otherwise obscure the change.
- Do not include chat transcripts, private file contents, credentials or personal information in logs, issues, documentation or generated artifacts.
- Keep public documentation consistent with implemented behavior and label limitations accurately.
