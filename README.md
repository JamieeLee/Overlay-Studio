# Overlay Studio

**Create stream overlays, channel graphics, social artwork and automatic Twitch ad marquees in one Windows desktop application.**

Overlay Studio combines a visual graphics editor and a dedicated ad marquee designer for streamers. Create editable browser-source overlays for OBS Studio, or export transparent still images for use on stream and elsewhere.

## Download

[Download the latest stable Windows x64 installer](https://github.com/JamieeLee/Overlay-Studio/releases/latest) · [All releases](https://github.com/JamieeLee/Overlay-Studio/releases)

Run the installer and open **Overlay Studio** from the Start menu. OBS Studio is required for live stream integration, but you can design graphics without connecting OBS or Twitch.

## Features

### Design Studio

- Editable artboards, layers, text, shapes, images and grouped components.
- 33 starter presets across live streams, stream screens, channel graphics and social media.
- Webcam and gameplay frames, chat frames, lower thirds, social cards, scoreboards, goal bars, banners and stream screens.
- Independent component and part styling, installed and bundled fonts, material finishes and stackable decorative effects.
- Positioning, snapping, resizing, image crop, motion and entrance/exit transitions.
- Editable animated HTML export, transparent PNG and WebP still-image export, and custom output resolutions.
- Reopen previously exported visual designs or edit third-party HTML, CSS and JavaScript in Custom HTML mode.

### Ads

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

## Working on the canvas (nightly)

In Design Studio, channel alerts and layered ads, the mouse wheel zooms around the pointer. Hold Space and drag or use the middle mouse button to pan. These actions leave layer sizes, saved positions and OBS output unchanged.

| Action | Shortcut |
| --- | --- |
| Zoom in or out | + or − |
| Fit the project / actual size | 0 / 1 |
| Show all visible layers / focus the selected layer | 2 / 3 |
| Duplicate / delete the selected layer | Ctrl+D / Delete |
| Move forward / backward in the stack | ] / [ |
| Nudge by one or ten pixels | Arrow / Shift+Arrow |
| Undo / redo | Ctrl+Z / Ctrl+Shift+Z or Ctrl+Y |
| Cancel a drag or exit preview | Esc |

Use **Output frame** to check which parts of a rotated or oversized layer fall inside the design. **Guides** controls grid visibility, spacing, snapping and edge or center alignment. Hold Alt while dragging to bypass snapping. Drag layer names to change the stack. While typing, undo and redo apply to the text field.

## Alerts and motion (nightly)

Use **Design Studio** for stream overlays and channel graphics. Try **Template → Chat · Pulse**, **Chat · Frost**, or **Chat · Voltage** and choose **New**. These animate the frame around your chat source. The transparent area leaves the messages visible.

Use **Alerts & Ads** for event graphics. The two workspaces keep separate edits, save targets and undo histories while Studio stays open.

1. Open **Alerts & Ads**. Choose **Ads → Template** for a **Scrolling marquee**, **Stationary message** or **Animated card**. The two message templates share your text, styling and synchronized countdown. The card plays once per ad break using the alert collection. Choose **Alerts → Event** for viewer events.
2. Choose an animated preset or **Blank** in the left dock. A preset replaces this event's layers. Undo restores your previous design. **Copy from Design Studio** is available when the other workspace contains a visual design.
3. Select a text layer and edit **Selected text**. Choose **Animate** to set keyframes, or customize materials and effects in the inspector. Click the preview to return to editing.
4. Select **Test alert** or **Test ad** to preview. Use the **Event** dropdown to add events marked + or reopen existing ones. **Remove event** removes the current event and its layers without changing the other workspace. Save the collection to update the file in OBS.

- **Overlay Studio** stands in for viewer and channel names during tests. Keep the placeholders in the design so live events display the actual names.
- Use `{user}`, `{channel}`, `{amount}` and `{message}` in text. Amount represents viewers, months, gifts, Bits or ad seconds according to the event. Only use the message field if you want viewer text shown on stream.
- **Test alert** plays sample data locally. **Test in OBS** requires the OBS WebSocket connection. Save and drag the blank preview source into a private preview scene once to project unsaved drafts, or target the matching saved HTML. Tests broadcast design data to OBS browser sources and can appear on air. Use trusted sources. Copies of the same design share a test ID.
- For live events, select **Connect Twitch** and supply a public Twitch app Client ID, save HTML, then add it to OBS as a Browser source. **While off air**, choose **Interact** and double-click the source. The code is visible on the output. Sign in as the broadcaster at https://www.twitch.tv/activate. Press Escape to hide the prompt. Repeat if the login expires or new permissions are needed. Grants stay in OBS browser storage. A blank Client ID provides test mode only.
- **Save → HTML** stores the entire collection in one file. Use that file once as a local Browser source. Refresh it in OBS after updating the file. All configured alert types share one Twitch WebSocket and one local playback queue. Reauthorize if you add new permissions. Scrolling and stationary messages use their own saved OBS source. Enable only the ad output you intend to show.
- **Test all** plays the collection locally. For OBS, choose **Test in OBS → Playback → Test all in succession**. The saved source queues incoming triggers in arrival order, with room for 50 waiting events. A keyframed timeline or timed exit advances on completion. Static, entrance-only and continuously looping designs use the fallback duration. Keep the browser source loaded. Refreshing or unloading it clears the queue. Once set up, you can close Studio.
- Choose a layer and open **Properties → Position & motion → Layer keyframes**. Set a time, offsets, scale, rotation and opacity. Set another time to animate between poses. Select a time to edit or delete it. Keyframes override motion presets on that layer and hold the final pose. Once a keyframe has a positive time, drag **Preview time** to inspect the animation locally. Click the canvas or **Stop preview** to return to editing.

### Projects and media (nightly)

Choose **Project folder** to create or select a shared default save location and reopen visual HTML files. Save each design as HTML to retain its layers, embedded images, keyframes and event settings. The folder lists up to 100 HTML files. The separate ad marquee retains its own linked path.

PNG, WebP and JPEG are stills. For silent animated exports, install FFmpeg on PATH and restart Studio. Choose WebM (VP9) or MOV (ProRes 4444) for alpha, GIF for limited transparency, or MP4, MKV, TS, FLV or AVI for opaque clips. Codec availability depends on your FFmpeg build and OBS installation. Choose even dimensions up to 4K, 1–60 seconds and 15, 30 or 60 fps. Rendering may take several minutes. Web Animation keyframes are sampled per frame; embedded GIFs and script-driven effects may follow real time. Use an OBS Media source for clips. Rendered media uses sample alert text and cannot receive live events.

## Set up an ad marquee

1. Open **Settings → Connections & ad setup → Add to OBS** to create a marquee, or **Overlay file** to import one.
2. Use **Alerts & Ads → Ads → Template** to customize the message and appearance, then save the marquee.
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
