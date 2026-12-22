# Overlay Studio

**Create stream overlays, channel graphics, social artwork and automatic Twitch ad marquees in one Windows desktop application.**

Overlay Studio combines a visual graphics editor and a dedicated ad marquee designer for streamers. Create editable browser-source overlays for OBS Studio, or export transparent still images for use on stream and elsewhere.

[What changed in 1.4.0](CHANGELOG.md) · [Report a problem](https://github.com/JamieeLee/Overlay-Studio/issues)

**Updating an existing OBS design?** For continuous previews, save the HTML again and refresh that browser source in OBS. Include your installed version and update channel when reporting an issue. Back up editable projects before updating; new drawing layers cannot be edited by older versions. Physical OBS/LAN acceptance and the expanded editor audit remain in progress.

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
4. Use **Save** for editable HTML, **Save As** for a separate copy and **Export** to choose the output format and resolution. **Open design** reopens HTML. **Import media** adds artwork to the current canvas. Choose several files or drop them together to add separate layers with one undo step. Select up to 128 MiB per batch in the desktop picker. Drop a single HTML design separately to open it. Linked marquees still open from Ads.
5. For OBS, use **Drag to OBS** on a saved stream design, or add the file manually as a Browser source (HTML) or Image source (PNG/WebP). Match the Browser source dimensions to the selected export resolution.

To revise an existing design, select **Open HTML** and choose its saved HTML file. Confirm replacement only when you intend to update that file. Preserve an HTML copy even when exporting still images.

## Working on the canvas

Design Studio, alerts, layered ads and timed ad messages share the same viewport controls. Zoom under the pointer with the wheel. Zooming out stops at **Fit**, including after a window, dock or canvas resize. In Fit, scrolling messages travel across the full workspace. Choose **Output frame** to check the exact entry and exit points at the OBS aspect ratio. Drag empty space to move the view. Over artwork, choose **Pan**, hold Space while dragging, or drag with the middle mouse button. Press **Esc** to leave Pan and **Fit** to recenter. Zoom and pan leave layer positions and OBS output unchanged.

Choose **Canvas** above the artwork to set its size in pixels. Pick a preset or type a width and height. You can keep layers centered or leave their coordinates alone. **Match export size to canvas** updates the output dimensions as well. Every event in a collection shares the canvas. For a standalone timed message this setting changes the preview only. Use matching Browser source dimensions in OBS.

### Countdown layers

Choose **Timer** under Basic objects. Start with a blank canvas for a transparent OBS source, or add it directly to Starting soon or any other design. Each timer has its own settings. Use the same typography, colors, materials, effects, positioning and animation controls as other text. The editing backdrop stays out of the file.

- **From source load** starts a duration of one second to 99 hours, 59 minutes and 59 seconds. Reloading the HTML restarts it. An alert timer starts when the event plays and ends with that event.
- **Until date and time** uses your computer’s local time when you set it and saves the exact instant. Choose this mode for a scheduled start that survives source reloads.
- Keep `{timer}` where the digits should appear, for example `Back in {timer}`. At zero, keep 00:00, hide the timer or show a message.
- **Preview motion** runs a test. Without keyframes, Animate lets you scrub up to the first minute of a timer or motion cycle. Stop returns to the editable pose. Save HTML for a working OBS countdown. A still export captures one frame.

### Thumbnails

For a thumbnail, choose **Design Studio → Thumbnail**. Edit the 1280 × 720 layers, add a photo with **Media** and export a PNG or JPEG. Save an HTML copy to keep the project editable.

| Action | Shortcut |
| --- | --- |
| Zoom in or out | + or − |
| Fit the project / actual size (at least Fit) | 0 / 1 |
| Show all visible layers / focus the selected layer | 2 / 3 |
| Extend or toggle a selection | Shift+click in Layers or on the canvas |
| Select all visible unlocked layers | Ctrl+A |
| Group / ungroup | Ctrl+G / Ctrl+Shift+G |
| Focus one group member | Ctrl+click |
| Cut / copy / paste layers within Studio | Ctrl+X / Ctrl+C / Ctrl+V |
| Send selection to back / bring to front | Shift+[ / Shift+] |
| Duplicate / delete selected layers | Ctrl+D / Delete |
| Move forward / backward in the stack | ] / [ |
| Nudge by one or ten pixels | Arrow / Shift+Arrow |
| Undo / redo | Ctrl+Z / Ctrl+Shift+Z or Ctrl+Y |
| Cancel a drag or exit preview | Esc |

Use **Output frame** to check which parts of a rotated or oversized layer fall inside the design. **Guides** controls grid visibility, spacing, snapping and edge or center alignment. Hold Alt while dragging to bypass snapping. The grid sits under artwork. Zooming out hides minor lines while retaining the original snap spacing. Drag layer names to change the stack. While typing, undo and redo apply to the text field.

### Layers, drawing and reuse

- Open **Layers → Arrange** to group, copy, align or distribute selected layers. Use Equal gaps X or Y to space differently sized objects evenly. Drag a selection to move it. Drag a corner to scale it or the top handle to rotate it. The inspector edits the active member. A group links selection and movement across saves. Group complete groups together to nest them. **Arrange → Group tree** lets you select any branch or one layer. Ungroup removes one level. Dragging a selected row moves the selection together and preserves its internal order.
- **Arrange → My assets** stores selected layers and their motion locally. Insert copies into other layered projects. Shelf storage is limited to 2 MB per profile. Keep HTML backups of important designs.
- Use **Draw** for a freehand stroke or **Path** to click successive points. Press Enter or double-click to finish a path. Backspace removes the last point and Esc cancels. Use **Close and fill** for polygons. Select **Edit points** to move individual points. **Smooth** bends the whole line. **Bend** adds handles to the active point. Drag either handle to adjust curvature, or hold Alt to move just one handle. Insert splits the next segment. Esc leaves point editing.
- Select a path and choose **Add text on this path**, or choose **Follow path** on a text layer. The text takes its own copy of the shape. Reverse path changes reading direction and preserves Bézier handles. Hide the original path if you only want the lettering. Use **Edit points** on the text to change the baseline or **Free text** to return to straight or arched type.
- Double-click lettering to select its text in Properties. On a text layer, drag corners to scale and edges to stretch. Use **Curve** to bend text and **Gradient & outline** for custom fills. Select a material to return to the preset appearance.
- Choose **Import media** or drop a PNG, JPEG, SVG, WebP, GIF, WebM or MP4 onto the canvas. SVG imports become a still image. Video layers loop silently. Files must decode in the local renderer. Still/video dimensions are limited to 16,384 per axis and 67,108,864 pixels; common raster headers are checked before decoding, while AVIF, SVG and video need a decoded-dimension check. For large photos, AVIF and BMP, Studio offers to make a smaller still copy from files up to 32 MB. WebM and MP4 clips can each be up to 16 MiB. Embedded still images and GIFs can each be up to 8 MiB. A visual HTML project can be up to 128 MiB, including all events. Base64 encoding adds about one third to media size. Use an OBS Media source for longer clips.
- **Media → Mask** clips images and videos to a preset or a copy of a drawn path with three or more points. Use **Color and focus** for brightness, contrast, saturation, hue and blur. **Replace media** keeps the layer's position, mask and keyframes.
- **Retouch** opens an image up to 16 megapixels for painting, erasing and restoring pixels. Pen pressure varies the brush diameter on supported tablets. Turn it off for a fixed width. Apply creates a still image, including when the source was animated. Studio may compress the copy as WebP. Undo in the main editor restores the previous layer. The source file stays untouched.

## Alerts and motion

Use **Design Studio** for stream overlays and channel graphics. Try **Template → Chat · Pulse**, **Chat · Frost**, or **Chat · Voltage** and choose **New**. These animate the frame around your chat source. The transparent area leaves the messages visible.

Use **Alerts & Ads** for event graphics. **File → Open design** opens design HTML from either workspace. Use **File → Open linked marquee** for an existing paired ad. Import media, Save As and Export on a linked message offer to copy it into the ad collection. This leaves the linked source and its custom CSS in place. The two workspaces keep separate edits, save targets and undo histories while Studio stays open.

1. In **Alerts & Ads**, choose **Alerts → Event** for viewer events or **Ads → Template** for ad artwork, scrolling marquees and stationary messages. You can add a marquee to a card or switch its motion without replacing the other layers. A message stays still for positioning until you use **Test ad**.
2. Use **Presets** to replace the event artwork. Ad message layers stay in place. **Components** lets you insert the same stream graphics as Design Studio. **Copy from Design Studio** replaces the entire event with your design.
3. Select a text layer and edit **Selected text**. Choose **Animate** to set keyframes, or customize materials and effects in the inspector. Click the preview to return to editing.
4. Select **Test alert** or **Test ad** to preview. Use the **Event** dropdown to add events marked + or reopen existing ones. **Remove event** removes the current event and its layers without changing the other workspace. Save the collection to update the file in OBS.

- **Overlay Studio** stands in for viewer and channel names during tests. Keep the placeholders in the design so live events display the actual names.
- Use `{user}`, `{channel}`, `{amount}` and `{message}` in text. Amount represents viewers, months, gifts, Bits or ad seconds according to the event. Only use the message field if you want viewer text shown on stream.
- Use **Lock view** to freeze pan and zoom. Drag inside the selected bounds to move the object. Drag the round arrow to rotate, holding Shift for 15° steps. Choose a backdrop under Preview. Guides controls custom color and grid opacity. These stay out of exported files.
- Select a layer and choose **Animate**. Try Slide in, Pop, Spin, Rise, Bounce or Swing. Copy motion and Paste motion transfer timing and keyframes to selected layers. Play or scrub the result, choose Previous or Next, drag keyframes to retime, or use Record pose. Effects follow visible artwork. Neon wipe lights the edges and inner openings as it moves. Light sweep highlights the surface. Select an effect placement to restrict it to the surface, outline or surrounding area.
- **Test in OBS** remembers the selected target type. Use the gear to change it. **Live sync** and **Endless** are available directly on the Design Studio and layered Ads/Alerts footer after setup. The settings dialog offers Test once, Endless (hold one version), and Live sync (send edits continuously). Re-export the matching HTML or save a new preview source with this build and refresh it in OBS first. Choose the target to start. Tests may be visible on stream. Click Live sync to hold or resume changes. Stop OBS restores normal saved design/ad playback or alert transparency; real events retain priority. The source also restores itself after 20 seconds without contact. Studio retries failed sends. OBS cannot confirm that the target is visible.
- Live sync and one-click tests send the current draft even if OBS still has an older saved copy loaded. Live sync reuses media already transmitted in the current session; the first send and recovery include current media. Large drafts use a chunk-aware receiver. Older exported HTML must be updated once by saving with this version and refreshing the source, or recreating the dedicated preview receiver. Subsequent edits need no extra export. OBS acknowledges delivery requests only. Check the preview for visibility.
- **Test alert** plays sample data locally. **Test in OBS** requires the OBS WebSocket connection. Save and drag the blank preview source into a private preview scene once to project unsaved drafts, or target the matching saved HTML. Tests broadcast design data to OBS browser sources and can appear on air. Use trusted sources. Copies of the same design share a test ID.
- For live events, select **Connect Twitch** and supply a public Twitch app Client ID, save HTML, then add it to OBS as a Browser source. **While off air**, choose **Interact** and double-click the source. The code is visible on the output. Sign in as the broadcaster at https://www.twitch.tv/activate. Press Escape to hide the prompt. Repeat if the login expires or new permissions are needed. Grants stay in OBS browser storage. A blank Client ID provides test mode only.
- **Save** stores the entire collection in one file. Use that file once as a local Browser source. Refresh it in OBS after updating the file. All configured alert types share one Twitch WebSocket and one local playback queue. Reauthorize if you add new permissions. For an existing standalone marquee, open **Ads → Template → Linked OBS source** and choose **Edit as layers** to copy it into the collection. The original file and its custom CSS stay separate. The collection uses its own Twitch connection settings. Save the collection as HTML and enable only the intended ad output in OBS. Live message layers use the remaining Twitch break time when supplied. An expired break is skipped. Local tests use the event duration.
- **Test all** plays the collection locally. For OBS, choose **OBS preview settings → Playback → Test all in succession**. The saved source queues incoming triggers in arrival order, with room for 50 waiting events. Live ads with Twitch timing play for the remaining break and skip expired breaks. A keyframed timeline or timed exit advances on completion. Static, entrance-only and continuously looping designs use the fallback duration. Keep the browser source loaded. Refreshing or unloading it clears the queue. Once set up, you can close Studio.
- Choose a layer and open **Properties → Position & motion → Layer keyframes**. Set a time, offsets, scale, rotation and opacity. Set another time to animate between poses. **Between poses** changes easing for the layer. Select a time to edit or delete it. Keyframes override motion presets on that layer and hold the final pose. Once a keyframe has a positive time, drag **Preview time** to inspect the animation locally. Click the canvas or **Stop preview** to return to editing.

### Record and adjust motion

1. Select a layer, open **Animate**, and set a time such as 2 seconds.
2. Choose **Record pose**. Drag on the canvas to set the offset at that time. Release to save the keyframe. Esc cancels. The layer keeps its base position.
3. Select a diamond in the timeline to load a pose, or drag it to change its time within the current timeline. The time field can extend the animation up to 60 seconds. **Copy +1s** repeats a pose one second later. **Reverse** reverses the selected layer’s keyframe order.
4. Scrub **Preview time** to see the composition. Use **Stop preview** to resume editing.

### Projects and media

Video travels inside the HTML file, so moving it to a second PC requires no separate media folder. The media inspector shows the selected file size. My assets, custom HTML and standalone marquee files retain separate budgets. For local OBS, click Add to OBS after saving visual HTML to create a file-backed source in the current scene or refresh an exact match while offline. Dragging still works. For two PCs, use a synchronized file on the OBS machine. Live draft updates use the same authenticated socket across the LAN.

Choose **Project folder** to create or select a shared default save location and reopen visual HTML files. Save each design as HTML to retain its layers, embedded images, keyframes and event settings. The folder lists up to 100 HTML files. Standalone timed messages retain their own linked paths.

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

### Visual projects

Use **Project folder → Design scenes** to keep a second scene open alongside the first. In **Layers → Arrange → My assets**, expand sharing, choose an original layer and select which properties should follow it. Insert a linked copy or link the selection. Moving a copy leaves its source in place. Edit an inherited category to make it local or use Detach. Republish changed scenes before going live.

**Project folder → Portable project** backs up visual designs and the layered event collection as an experimental .osproj file. Keep paired ad files, custom HTML and installed fonts separately. Include My assets optionally in the backup or preserve those presets separately. Restore reviews target choices and font availability. Reconnect Twitch and verify OBS mappings. Save browser-source HTML for each scene separately.

**Open design** can convert simple SVG shapes and single text elements into editable layers. Complex SVG documents, including arbitrary paths or transforms, require **Import media** for a flattened copy. Preserve the original vector file.

### Layered artwork and OBS recovery

Open design accepts .ora files with PNG layers. Studio preserves positions, stacking order, supported blends, layer opacity and nested membership. Folder visibility and locks apply to children. Original folder names and editable text inside PNGs are unavailable. Unsupported masks, composite modes or group opacity stop conversion before replacement. Save the converted copy as HTML. Keep the original .ora file.

If a source reloads during Live sync or Endless, use **Resend** to include all media in the next preview. To reload a published file on either PC, wait for file sync, then use **OBS preview settings → Refresh published source → List OBS files**. Check the full path on that machine before refreshing. This action is disabled while streaming or recording.

### Reuse scenes and step through motion

In **Project folder → Design scenes**, Duplicate scene creates an independent design. Linked copy follows the original layers’ text, motion and styling through other linked copies. Edit a category to override it locally. Placement, resizing, media files and new layers remain independent. Available component-part appearance categories can be linked separately. Missing or ambiguous links keep the last resolved appearance. Use My assets to change a link.

Use **Portable project → Import scenes** to add independent copies without replacing your open work. Include My assets is optional for manual backups. Restoring those entries asks before merging into the local shelf. Backups written by this build include a corruption check. Earlier backups can still be read. Keep account settings, fonts and standalone linked ads separately.

In Layer keyframes, Previous and Next jump between poses. The frame buttons step the preview at the selected rate. This preference does not change the exported frame rate.

Use **Open design** or drop a classic 8-bit RGB .psd with raw or PackBits pixel layers. Studio reads RGB, optional transparency, offsets, names, opacity and supported blends. Folder visibility and position locks apply to children. Color profiles and folder names are omitted. Group blending can differ. Text layers, masks, smart objects, adjustment layers and unsupported blends require conversion in the source editor first. Keep your original PSD and save the Studio copy as HTML.

For rehearsal, open **Layer keyframes → Preview range**. Scrub or step to a frame, choose **Set in**, move forward and choose **Set out**. Enable **Loop** and press **Play**. **Reset** restores the full range. Ranges are temporary per design and event. They leave exported timing and OBS playback unchanged.

In **Layers → Arrange → Group tree**, drag a layer or a group title above or below another layer. It joins the destination parent. For keyboard use, choose **Move**, then the destination layer to place it above. Locked selections stay put. Undo restores membership and order together.

If a shared source disappears, open **My assets** in the affected scene or event. Choose **Repair** for that layer, select a replacement and review the shared categories before applying. **Detach** keeps the current appearance locally.
