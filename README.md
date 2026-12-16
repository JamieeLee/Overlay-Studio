# Twitch Overlay

Twitch Overlay is a Windows desktop application for creating, editing and testing Twitch stream overlays for OBS Studio. Create general-purpose HTML browser sources or configure Twitch-aware ad marquees using the integrated designer.

## Download and install

1. Open [Releases](https://github.com/JamieeLee/Twitch-Overlay/releases).
2. Download the Windows x64 installer (`Twitch_Overlay_Setup_<version>.exe`) when a release is available.
3. Run the installer and launch **Twitch Overlay** from the Start menu.

For experimental builds, see [Development channels](#development-channels). No separate HTML editor or background service is required.

## Create an overlay

1. Open **Overlays**.
2. Choose a starter design: Blank canvas, Starting soon, Be right back, Stream ending or Lower third.
3. Select **New overlay**.
4. Edit the HTML, CSS or JavaScript and review the static preview.
5. Select **Export HTML** and save the overlay to a new file.
6. In OBS, add a **Browser** source, enable **Local file**, choose the exported HTML and set the dimensions for your scene.

The preview displays inline HTML and CSS without executing JavaScript or loading external resources. Test trusted interactive overlays in OBS. Keep any relative assets alongside the exported file.

## Edit an existing overlay

Open **Overlays → Import HTML**, select an existing HTML file and make the desired changes. Export to a new filename to preserve the original. Update the corresponding OBS Browser source to use the new file when ready.

## Configure an ad marquee

1. Open **Ad setup → Add to OBS** and create a marquee, or open **Overlay file** to import one.
2. Open **Ad design** to customize text, fonts, colors, placement, motion, materials and transitions.
3. Save the marquee and add it to OBS using the source instructions.
4. For automatic ad detection, open **Ad setup → Twitch** and follow the authorization steps using a Twitch application client ID.
5. Configure OBS WebSocket in **Ad setup → OBS** to enable testing from the designer.

Twitch authorization is optional for design and local testing. Saved marquees run in OBS independently of Twitch Overlay.

## Import from Ad Overlay Studio

Twitch Overlay and Ad Overlay Studio have separate installation identities, application profiles and update feeds. Neither application automatically migrates or overwrites the other's settings.

- **Import a copy:** In **Ad setup → Overlay file**, select **Import a copy**, then choose an existing generated marquee HTML. The suite saves a separate copy under Documents / Twitch Overlay and retains the design and pairing data. Point OBS at the copied source when ready. Do not run both paired copies simultaneously.
- **Link existing marquee:** Select this option only when intentionally editing the original HTML in place. Saving changes can affect the existing OBS source and the standalone editor's linked file.

Configure OBS WebSocket, preferences and the update channel separately in each application. Keep paired HTML files private.

## Development channels

| Channel | Git branch | Distribution |
| --- | --- | --- |
| Nightly | `nightly` | [GitHub Actions](https://github.com/JamieeLee/Twitch-Overlay/actions/workflows/nightly.yml) — Windows installer artifact from a successful build |
| Development (PTR) | `dev` | [Releases](https://github.com/JamieeLee/Twitch-Overlay/releases) — approved prerelease installer |
| Release (stable) | `main` | [Releases](https://github.com/JamieeLee/Twitch-Overlay/releases) — stable installer |

Nightly artifacts include an EXE installer and verification metadata. Extract the downloaded artifact and run the installer. Nightly in-app updates require the GitHub CLI and GitHub authentication. Choose the update channel in **Preferences → Updates**. All channels of Twitch Overlay share its own profile; they do not share Ad Overlay Studio's profile.

## Troubleshooting

- If an overlay is not visible in OBS, verify the Browser source's local file, dimensions and visibility.
- For automatic ad detection, verify Twitch authorization in the ad source. Use only one active copy of a paired marquee.
- For live OBS tests, verify the OBS WebSocket server, port and password.
- For changes to a saved HTML file, refresh the matching OBS browser source if necessary.

[Report an issue](https://github.com/JamieeLee/Twitch-Overlay/issues) · [Development guide](DEVELOPMENT.md) · [Changelog](CHANGELOG.md)

MIT License. Created by Jamie Linux.
