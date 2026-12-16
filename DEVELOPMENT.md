# Development

This suite imports the ad-overlay development baseline at JamieeLee/Twitch-Ad-Overlay@0560f9c6a7efd6faa47a24152699d5f9ecfa034c.

Work on nightly; do not publish or merge without approval. Run python tools/build.py and npm test, then launch npm start for manual validation. Keep the ad marquee runtime and generated file compatibility intact. General HTML is previewed in a sandboxed iframe without scripts or external resources and exported to a new file only. Do not relax the existing marquee-specific file-store protections.

Before enabling release workflows, audit installer identity, update feed, artifact names, integrity manifests, Windows packaging, and compatibility with existing OBS sources. See README.md for current scope.
