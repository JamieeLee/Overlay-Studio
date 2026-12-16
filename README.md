# Ad Overlay Studio

**Show viewers when Twitch ads are playing, with a customizable overlay that disappears automatically when the ad ends.**

Ad Overlay Studio lets you design scrolling or stationary ad messages, preview them, and test them directly in OBS. Once Twitch is connected in OBS, you do not need to keep Studio open.

[Download latest stable release](https://github.com/JamieeLee/Twitch-Ad-Overlay/releases/latest) · [All releases](https://github.com/JamieeLee/Twitch-Ad-Overlay/releases) · [What's new](CHANGELOG.md)

> **Version 1.2.0 development guide:** Studio is distributed as a Windows desktop application. Previous HTML editor releases remain available in release history. Existing generated OBS overlay HTML files are supported. Some controls in this guide may not be available in older releases.

## 1. Install Studio

Download the Windows x64 installer from the latest release, run it, and open Ad Overlay Studio from the Start menu. Future updates are delivered through Studio's built-in updater; no manual ZIP extraction or GitHub workflow access is needed for stable or PTR updates.

### Migrating from the standalone HTML editor

1. Back up your existing generated marquee HTML.
2. Install the Windows application and open **Connect → Overlay file**.
3. Select **Import existing marquee** and choose the exact HTML file already used by OBS (not Setup.html).
4. Save changes and refresh the existing OBS source when needed. Keep the original file path and source; your design and pairing are preserved. Re-enter OBS WebSocket settings if needed.

You do not need to pair Twitch again unless its authorization is no longer valid. OBS continues to run the overlay even when Studio is closed.

The Windows installer is unsigned, so Windows may show a security warning. Download only from the official repository.

## 2. Create or import your overlay

Open **Connect**.

- **New overlay:** Open **Connect → Add to OBS** and click **Create & save marquee**. Studio saves to Documents / Ad Overlay Studio by default.
- **Existing overlay:** Open **Connect → Overlay file** and click **Import existing marquee** and select your saved HTML. This preserves your design and Twitch pairing.
- You can design, save and test without connecting Twitch. Connect later to enable automatic ad detection.

Keep the generated HTML private and in a permanent location.

## 3. Design your overlay

Open **Design**, choose a preset from the **Materials** tab, and customize it using the live preview and right-hand Properties inspector. The canvas stays in view. Switch property groups using the inspector selector, or open the Materials tab. Drag the divider to resize the inspector. Use − and + for 5-percentage-point zoom steps, or click the current zoom percentage for a slider, direct entry and exact 16:9 fitting. Fit fills the available canvas without stretching text. Ctrl+plus and Ctrl+minus zoom the canvas; Ctrl+0 fits it. Interface scaling is independent in Preferences. Use the top toolbar to save or discard edits, and the bottom status bar to check the linked file and save status.

| Control | What you can do |
| --- | --- |
| Content | Write your message and optionally display remaining ad time, total duration or channel name. |
| Typography | Choose or type an installed font family, or use bundled Coiny; adjust weight, style, size and color. |
| Appearance | Choose solid colors, gradients, animated materials, metallic finishes, neon and more. |
| Display & transitions | Choose screen position, continuous scrolling or stationary text, travel direction, mirrored placements, edge padding and entrance/exit effects. |
| Finish & motion | Adjust surface effects, particles, pulse and animation speed. |
| 3D depth, outline & glow | Add depth, rims, outlines and lighting. |
| Drop shadow | Adjust shadow color, opacity, blur and position. |
| Advanced typography | Adjust letter spacing. |
| Custom CSS | Enable overrides and enter your own overlay styles. |

**Seconds per full pass** controls how long a complete scroll takes. Use **Replay** to preview transitions, or **Pop-out preview** for a separate preview window.

Bundled fonts are embedded in generated OBS HTML and work offline. To use another font, install it in Windows (right-click the font file and choose Install), then reopen the font selector or restart Studio. For two-PC streaming, install the same system font on the OBS computer. Missing fonts fall back to Arial. Studio does not copy or redistribute your installed font files.

Import or export themes to reuse your design. Theme files contain design and message settings, not Twitch pairing credentials.

Click **Save changes** when you are happy with the result. **Discard edits** restores saved settings. You can also enable auto-save in **Connect → Overlay file**. When finishing or closing the desktop editor, use the exit prompt to save or discard pending edits, or keep editing.

## 4. Add the overlay to OBS

1. Open **Connect → Add to OBS** in Studio.
2. Drag the marquee into the OBS Sources panel.
3. If drag-and-drop does not work, add a **Browser Source** manually, name it **Twitch Ad Marquee**, enable **Local file**, and select your generated HTML.
4. Set the source width and height to match your OBS base canvas (for example, 1920 × 1080).
5. Leave **Shutdown source when not visible** and **Refresh browser when scene becomes active** disabled.
6. Remove any OBS Scroll filter from this source; Studio handles movement.
7. In additional scenes, use **Add Existing** to reuse the same browser source.

The overlay is transparent between ads and tests. This is normal.

## 5. Connect Twitch for automatic ad detection

1. Enable two-factor authentication on your Twitch account if needed.
2. Open the [Twitch Developer Console](https://dev.twitch.tv/console/apps) and register an application.
3. Select **Public** as the client type. If a redirect URL is required, enter `https://localhost`.
4. Copy the application's Client ID. You do not need a client secret.
5. In Studio, open **Connect → Twitch**, enter the Public Client ID and optionally your channel name.
6. Click **Connect Twitch & create marquee** (or the connect action for your existing marquee). Studio saves or updates the linked HTML.
7. Add the source to OBS if you have not already done so. If it is already installed, refresh the existing source.
8. When OBS displays an authorization code, visit [twitch.tv/activate](https://www.twitch.tv/activate), sign in as the broadcaster and approve the code.

Studio requests permission to read your channel's ad information (`channel:read:ads`). Once OBS confirms the connection, you can close Studio. OBS retains its own Twitch authorization.

## 6. Test your overlay in OBS

Set up OBS WebSocket to send tests from Studio:

1. In OBS, open **Tools → WebSocket Server Settings**.
2. Enable the server and authentication.
3. In **Connect → OBS WebSocket**, enter the IP address, port and password. Use `127.0.0.1` on the same computer, or the streaming PC's private IP on a two-PC setup. The default port is 4455.
4. Check the connection, then return to **Design**.

Use the **OBS test** controls beneath the preview:

| Test | Purpose |
| --- | --- |
| 10s / 60s | Preview a timed ad message. |
| Full pass | Watch one complete pass at your configured speed. |
| Showcase | Temporarily cycle through materials in Studio and OBS without changing the saved design. |
| Endless (∞) | Run a continuous test of the selected design. |
| Stop | End the test. |

Enable **Live sync** to start an endless preview in OBS and see edits as you make them. Disable Live sync or press Stop to end it. Showcase cycles materials temporarily without changing your design. OBS tests require a linked marquee. Save changes to make them permanent. Real ads take priority over tests. Endless testing stops automatically if Studio closes or loses its connection. Test while offline if you do not want viewers to see the overlay.

WebSocket is only needed for Studio's remote testing and refresh controls, not normal automatic ad detection.

## 7. Update or reconnect

Select Release (stable, default), Development (PTR), or Nightly (advanced) in Preferences → Updates. Studio checks automatically while open. When an update is offered, click **Download update**, then **Close & update** when ready. Save or discard pending edits first. Studio identifies the target version, verifies the staged installer and displays its checksum.

**Installation integrity:** Use **Verify installation** to compare the installed packaged files against the official manifest for that version. Manual update checks also request this verification. The two displayed SHA-256 values summarize the expected and actual file hashes. If they differ, obtain a clean installer from the official repository. This check does not scan for malware, detect all additional files or authenticate the publisher. Older releases and expired Nightly or removed PTR assets may lack a reference manifest.

**Update channels:** Unified builds share one Windows installation and settings. Nightly needs the official GitHub CLI (`gh`) and your own GitHub authentication (`gh auth login --hostname github.com`); Git itself is not required by the updater. Studio offers an optional WinGet installation of GitHub CLI. Switching back to Release or PTR can install an older version, and older published builds may not expose Nightly until the unified updater reaches those channels.

**Migrating the old standalone Nightly:** close it and preserve any saved marquee HTML and its existing OBS source. Install the new unified build into the regular Ad Overlay Studio location (not the old Nightly folder). Relink your existing marquee and restore any separate Nightly preferences manually. Once verified, uninstall the old separately named Nightly application; its files and profile are not automatically deleted or merged. The old updater intentionally cannot fetch unified artifacts.

After updating, save the linked marquee once and refresh its existing OBS browser source to apply the new runtime. You should not need to create another source or pair Twitch again.

If Twitch authorization expires or is revoked, open **Connect → Twitch** and choose **Reconnect Twitch / change account**, save the existing marquee, refresh it in OBS and approve the new code. A remembered pairing does not guarantee that Twitch authorization is still valid.

## Graphics and interface preferences

In **Preferences → Interface**, adjust interface scaling, window placement and the optional fullscreen clock. Canvas zoom is separate.

In **Preferences → Performance**, Automatic is recommended. On Windows, Studio prefers ANGLE Vulkan for a single detected GeForce RTX 40- or 50-series GPU; other configurations use Chromium's default selection. Manual Direct3D 11, experimental Direct3D 11-on-12 and Vulkan, and software rendering are available. Restart Studio to apply a backend change. Startup recovery may choose a safer backend after a failed launch. Diagnostics report the active backend, GPU name and individual rendering features in plain language. A CPU fallback for page compositing does not necessarily mean all GPU acceleration is disabled. These settings do not change OBS rendering.

## Two-PC streaming

Keep the private marquee in a private synced folder such as OneDrive, and wait for synchronization before refreshing OBS. Select the correct local path on the streaming computer. Pair Twitch on the computer running OBS.

If WebSocket cannot connect remotely, verify the streaming PC's IP, port and password. From PowerShell on the editing PC, run:

```powershell
Test-NetConnection -ComputerName <OBS-IP> -Port 4455
```

If blocked, allow TCP 4455 on the streaming PC's firewall for the editing PC's IP on the Private network profile. Keep authentication and the firewall enabled. Do not forward this port on your router.

## Troubleshooting

| Problem | Solution |
| --- | --- |
| Nothing appears between ads | Expected behavior. Run an OBS test. |
| Overlay restarts when switching scenes | Reuse the same source and disable shutdown and scene refresh. |
| Text wraps or wipes unexpectedly | Disable the OBS Scroll filter and check custom CSS. |
| Edits are not visible | Save to the exact HTML file OBS uses, wait for sync if applicable, and refresh the source. |
| Studio cannot reopen the marquee | Import the original marquee file again. |
| Drag-and-drop fails | Use the manual Browser Source method. Try running OBS without administrator elevation. |
| Twitch approval is missing | Refresh the existing source and check the pending approval instructions in Connect. |
| WebSocket connection fails | Verify server status, address, port, password and firewall settings. |
| Studio flickers or fails to render | Try another backend in Preferences → Performance, or launch Studio with `--studio-safe-graphics` to use software rendering. |

## Privacy

Never share your generated private HTML, pairing codes, tokens or OBS password. You can revoke Twitch authorization in [Twitch Connections](https://www.twitch.tv/settings/connections).

## Support

Designed by [Jamie Linux](https://www.twitch.tv/jamielinux).

[Report a problem](https://github.com/JamieeLee/Twitch-Ad-Overlay/issues) · [Support the project](https://streamlabs.com/JamieLinux/tip) · [Development and testing](DEVELOPMENT.md)

MIT licensed.
