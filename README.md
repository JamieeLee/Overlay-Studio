# Overlay Studio

Overlay Studio is a Windows desktop application for creating, editing and testing streaming graphics and OBS overlays. Create visual browser-source overlays and Twitch-aware ad marquees in one integrated studio. The visual designer includes an artboard, layers, object tools, properties and the shared text material library.

## Download and install

1. Open [Releases](https://github.com/JamieeLee/Twitch-Overlay/releases).
2. Download the Windows x64 installer (`Twitch_Overlay_Setup_<version>.exe`) when a release is available.
3. Run the installer and launch **Overlay Studio** from the Start menu.

For experimental builds, see [Development channels](#development-channels). No separate HTML editor or background service is required.

## Create an overlay

1. Open **Design Studio** and select a starter template, or start with a blank artboard.
2. Select a ready-made component from the library: webcam frame, chat frame, lower third, social card, scoreboard, goal bar, banner or stream screen. Basic text, shapes and images are also available.
3. Select a component to edit its labels, values, colors, finish, typography and appearance. Use **Properties** for compact controls and **Materials** for finishes and text art. Select the entire component or expand its parts in Layers to style individual elements. Use the font picker to browse installed and bundled fonts.
4. Arrange layers on the artboard. Drag to move and resize; hold Shift while resizing to retain proportions or Alt while dragging to bypass snapping. Reorder, hide, lock, duplicate or delete layers using Layers. Drag image files onto the artboard, or use Image to import them; adjust fit and crop in Properties. Drag the inspector divider to resize it or collapse it for more canvas space.
5. Select **Save**, choose HTML (editable and animated), PNG or WebP (static images), and choose an output resolution or enter a custom size. The original layout remains editable and does not need rebuilding at another resolution.
6. Drag the saved overlay directly into OBS Sources using **Drag to OBS**, or open the ad installation controls from **Settings** when working with an ad marquee. If the drop is not recognized, use **Show in Explorer** or add a Browser source for HTML / Image source for PNG or WebP manually. Set the HTML Browser source dimensions to the selected output resolution.

Camera and chat frames have transparent centers. Place the matching OBS camera or chat source underneath the overlay. Scoreboards and goal bars currently use manually entered values; live event/data bindings are not included yet.

PNG and WebP are still images with transparency; they do not contain editable layers or animations. Save an HTML version to preserve your editable project. If OBS does not accept WebP, use PNG.

### Change output resolution

Reopen an exported visual overlay, choose **Save**, select the new resolution, and select the existing export file. Confirm replacement when prompted. The studio refuses to overwrite unrelated HTML and ad marquee files. Change the Browser source width and height in OBS to match, then refresh it if needed.

Different aspect ratios can preserve proportions with transparent margins (Fit), or stretch the artwork to fill the output. Fit is the default. Changing output resolution does not alter the saved layer coordinates.

### Component library and effects

Browse or search Live stream, Stream screens, Channel graphics and Social media. Starting Soon, BRB, Ending, Offline and Technical Difficulties are separate editable presets. Webcam and gameplay frames, guest nameplates, social handles, lower thirds, event cards, scoreboards and goals can be combined on one artboard.

Select any unlocked object and open **Effects** to add neon glow, pulsing glow, fire, electric edge, light sweep or drop shadow. Effects stack independently of the material. For grouped components, select the entire component or an individual part. Change each effect's color, intensity and animation speed where applicable, toggle it off or remove it. HTML retains animations; PNG and WebP capture a still frame. The decorative fire and electric effects use local CSS and browser animations without external resources.

Event cards, scores and goals are manually editable graphics, not automatically triggered Twitch alerts.

### Workspace and destinations

Use **Design Studio** for general graphics and **Ad Designer** for the Twitch ad marquee. **Settings** contains the existing Twitch pairing, OBS connection and ad setup pages. Click a connection indicator to open its settings directly.

Choose a library category for Live stream, Stream screens, Channel graphics or Social media. Select **New design** in the library to start with the preset's intended dimensions, or **Insert object** to add it to the current design. Save HTML to retain editable layers and animations, or PNG/WebP for still graphics. Saved OBS designs show a contextual drag action.

The contextual typography toolbar, nine-point positioning, motion, transitions and quick materials shelf follow the Ad Designer's visual style. Preview motion before exporting; HTML plays it on load, while still images use the resting layout. An exit animation needs a nonzero auto-exit time.

## Edit an existing design

Select **Open HTML** and choose a previously exported Overlay Studio visual document. Its artboard and editable layers are restored. Export changes to a new filename to preserve the original, or explicitly replace an existing visual export.

Third-party or hand-written HTML opens in **Custom HTML** mode. Use the source editor for HTML, CSS and JavaScript changes. The static preview does not execute scripts or load external resources; test trusted interactive overlays in OBS. Arbitrary HTML is not automatically converted to visual layers. Keep any relative assets alongside its exported file.

## Configure an ad marquee

1. Open **Settings → Connections & ad setup → Add to OBS** and create a marquee, or open **Overlay file** to import one.
2. Open **Ad Designer** to customize text, fonts, colors, placement, motion, materials and transitions.
3. Save the marquee and add it to OBS using the source instructions.
4. For automatic ad detection, open **Settings → Connections & ad setup → Twitch** and follow the authorization steps using a Twitch application client ID.
5. Configure OBS WebSocket in **Settings → Connections & ad setup → OBS** to enable testing from the designer.

Twitch authorization is optional for design and local testing. Saved marquees run in OBS independently of Overlay Studio.

## Import from Ad Overlay Studio

Overlay Studio and Ad Overlay Studio have separate installation identities, application profiles and update feeds. Neither application automatically migrates or overwrites the other's settings.

- **Import a copy:** In **Settings → Connections & ad setup → Overlay file**, select **Import a copy**, then choose an existing generated marquee HTML. The suite saves a separate copy under Documents / Twitch Overlay and retains the design and pairing data. Point OBS at the copied source when ready. Do not run both paired copies simultaneously.
- **Link existing marquee:** Select this option only when intentionally editing the original HTML in place. Saving changes can affect the existing OBS source and the standalone editor's linked file.

Configure OBS WebSocket, preferences and the update channel separately in each application. Keep paired HTML files private.

## Development channels

| Channel | Git branch | Distribution |
| --- | --- | --- |
| Nightly | `nightly` | [GitHub Actions](https://github.com/JamieeLee/Twitch-Overlay/actions/workflows/nightly.yml) — Windows installer artifact from a successful build |
| Development (PTR) | `dev` | [Releases](https://github.com/JamieeLee/Twitch-Overlay/releases) — approved prerelease installer |
| Release (stable) | `main` | [Releases](https://github.com/JamieeLee/Twitch-Overlay/releases) — stable installer |

Nightly artifacts include an EXE installer and verification metadata. Extract the downloaded artifact and run the installer. Nightly in-app updates require the GitHub CLI and GitHub authentication. Choose the update channel in **Settings → Updates**. All channels of Overlay Studio share its own profile; they do not share Ad Overlay Studio's profile.

## Troubleshooting

- If an overlay is not visible in OBS, verify the Browser source's local file, dimensions and visibility.
- For automatic ad detection, verify Twitch authorization in the ad source. Use only one active copy of a paired marquee.
- For live OBS tests, verify the OBS WebSocket server, port and password.
- For changes to a saved HTML file, refresh the matching OBS browser source if necessary.

[Report an issue](https://github.com/JamieeLee/Twitch-Overlay/issues) · [Development guide](DEVELOPMENT.md) · [Changelog](CHANGELOG.md)

MIT License. Created by Jamie Linux.

Independent software; not affiliated with, endorsed by, or sponsored by Twitch or OBS Studio. Existing internal filenames, repository URLs and storage paths retain their original names for compatibility.
