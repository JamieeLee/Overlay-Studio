# Overlay Studio

**Create stream overlays, channel graphics, social artwork and automatic Twitch ad marquees in one Windows desktop application.**

Overlay Studio combines a visual graphics editor and a dedicated ad marquee designer for streamers. Create editable browser-source overlays for OBS Studio, or export transparent still images for use on stream and elsewhere.

## Download

[Download the latest stable Windows x64 installer](https://github.com/JamieeLee/Overlay-Studio/releases/latest) · [All releases](https://github.com/JamieeLee/Overlay-Studio/releases)

Run the installer and open **Overlay Studio** from the Start menu. OBS Studio is required for live stream integration, but you can design graphics without connecting OBS or Twitch.

## Features

### Design Studio

- Editable artboards, layers, text, shapes, images and grouped components.
- 30 starter presets across live streams, stream screens, channel graphics and social media.
- Webcam and gameplay frames, chat frames, lower thirds, social cards, scoreboards, goal bars, banners and stream screens.
- Independent component and part styling, installed and bundled fonts, material finishes and stackable decorative effects.
- Positioning, snapping, resizing, image crop, motion and entrance/exit transitions.
- Editable animated HTML export, transparent PNG and WebP still-image export, and custom output resolutions.
- Reopen previously exported visual designs or edit third-party HTML, CSS and JavaScript in Custom HTML mode.

### Ad Designer

- Design scrolling or stationary ad messages with customizable text, fonts, materials, placement, motion and transitions.
- Optional Twitch authorization for automatic ad detection and OBS WebSocket integration for testing.
- Import a copy of an existing Ad Overlay Studio marquee or explicitly link the original HTML file.
- Saved marquees run directly in OBS without keeping Overlay Studio open.

## Getting started

1. Open **Design Studio** and select a template or start with a blank artboard.
2. Choose **New design** to start with a preset's intended dimensions, or **Insert object** to add a component to your current artboard.
3. Select objects or individual parts and customize them using **Properties**, **Materials** and **Effects**. Arrange, resize, reorder, hide or lock layers as needed.
4. Select **Save** and choose an output format and resolution. Use HTML to retain editable layers and animations; PNG and WebP are static images.
5. For OBS, use **Drag to OBS** on a saved stream design, or add the file manually as a Browser source (HTML) or Image source (PNG/WebP). Match the Browser source dimensions to the selected export resolution.

To revise an existing design, select **Open HTML** and choose its saved HTML file. Confirm replacement only when you intend to update that file. Preserve an HTML copy even when exporting still images.

## Set up an ad marquee

1. Open **Settings → Connections & ad setup → Add to OBS** to create a marquee, or **Overlay file** to import one.
2. Use **Ad Designer** to customize the message and appearance, then save the marquee.
3. Add the saved HTML to OBS as a local Browser source.
4. For automatic ad detection, follow the authorization instructions under **Settings → Connections & ad setup → Twitch** using a Twitch application client ID.
5. Configure **OBS WebSocket** in the same settings area to enable live testing.

Twitch authorization is optional for design and local testing. Keep paired HTML files, tokens, pairing codes and OBS credentials private.

Overlay Studio and Ad Overlay Studio maintain separate installation profiles and update feeds. Import a copy to preserve the original marquee, or link the existing file only if you intend to edit it in place. Do not run two paired copies simultaneously.

## Updates and development channels

Choose an update channel under **Settings → Updates**.

| Channel | Downloads |
| --- | --- |
| Stable | [Latest release](https://github.com/JamieeLee/Overlay-Studio/releases/latest) |
| Development (PTR) | [Prereleases](https://github.com/JamieeLee/Overlay-Studio/releases) |
| Nightly | [GitHub Actions builds](https://github.com/JamieeLee/Overlay-Studio/actions/workflows/nightly.yml) |

Nightly installers are distributed as GitHub Actions artifacts. Extract the installer from a successful build before running it. In-app Nightly updates require an authenticated GitHub CLI installation. PTR and Nightly are intended for testing.

## Notes and troubleshooting

- Camera and chat frames have transparent centers; place the matching OBS sources underneath them.
- Event cards, scoreboards and goals use manually entered values. Automatic live event bindings are not currently included.
- PNG and WebP do not retain editable layers or animation. Use HTML for editable designs and animated Browser sources.
- Custom HTML previews do not execute scripts or load external resources. Test trusted interactive files in OBS.
- If an OBS overlay is not visible, check its file path, dimensions and visibility. Refresh the Browser source after editing its HTML if necessary.
- If ad detection or live testing fails, check Twitch authorization and OBS WebSocket settings respectively.

[Changelog](CHANGELOG.md) · [Report an issue](https://github.com/JamieeLee/Overlay-Studio/issues) · [Development guide](DEVELOPMENT.md)

MIT License. Created by Jamie Linux.

Independent software; not affiliated with, endorsed by, or sponsored by Twitch or OBS Studio.
