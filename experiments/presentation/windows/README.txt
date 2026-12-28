Overlay Studio Native Mirror — EXPERIMENTAL TEST KIT
Windows x64 / OBS Studio 33.0.3 only.

Extract the entire ZIP. Close OBS. Double-click Install.cmd (confirm UAC prompt).
Open OBS and add a new source named Overlay Studio Native Mirror (Experimental).
Set port 19987, width 1920, height 1080. Reset source transform and fit to canvas
if testing a 1920x1080 OBS base canvas. Use a test scene, not a live stream.
Double-click Start Test Sender.cmd ON THE SAME PC. Orange corner markers show
the actual output raster; a lavender triangle (360x160 at X=0,Y=0), colored
rectangles, translucent rectangle and green moving rectangle appear.
Close the sender and confirm the source clears. Start Offset Test.cmd separately
to show the same triangle at X=-80,Y=0; only pixels inside the output frame
are visible. Try closing and restarting the sender (reconnect).
The packaged sender is a synthetic canonical Studio model, not your running
Studio draft. It never loads your files, account, or OBS settings. Loopback
only: no LAN/firewall changes. GPU zero-copy and live draft integration are not
included. Compare exact output frame rather than the editor's overscan grid.

To remove, close OBS and double-click Uninstall.cmd. Existing scenes and other
plugins are not modified. Remove the test source from the test scene yourself.
The script installs only the named plugin folder in OBS 33's ProgramData layout.
For portable/custom OBS, run install.ps1 manually with -ObsRoot <folder> and
-Portable only for a separate portable install; removal uses the same options.
PowerShell execution policy bypass in CMD is invocation-scoped, not a system
policy change. Build kit is unsigned experimental CI output, not a public
release. DLL source, exact upstream source/runtime provenance and license
notices are included in source/. OBS must already be installed.
