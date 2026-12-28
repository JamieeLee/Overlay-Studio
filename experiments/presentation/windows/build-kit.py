"""Build isolated OBS 33.0.3 x64 test kit using exact official runtime and public headers."""
from pathlib import Path
import argparse, concurrent.futures, hashlib, json, os, re, shutil, struct, subprocess, sys, zipfile

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
OBS_COMMIT = "f2aa9ce69caa7239ef26660b5889de4f53d9880e"
ASSETS = {
    "obs": ("https://github.com/obsproject/obs-studio/releases/download/33.0.3/OBS-Studio-33.0.3-Windows-x64.zip", "18a68c325adbda6f6082d5281021a8d1e35a6432842800618e8690b71925c107"),
    "zlib": ("https://github.com/madler/zlib/releases/download/v1.4/zlib14.zip", "38bc7ed1c8ac3c870a159623deacf74a46c393ae1ad23f1dca1ed8e272deb058"),
    "electron": ("https://github.com/electron/electron/releases/download/v45.7.0/electron-v45.7.0-win32-x64.zip", "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82"),
}
PLUGIN = "overlay-studio-native-mirror"

def run(*args, **kw):
    print(">", *(str(a) for a in args), flush=True)
    return subprocess.run([str(a) for a in args], check=True, **kw)

def sha(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def download(key, work):
    url, digest = ASSETS[key]
    archive = work / f"{key}.zip"
    if not archive.exists() or sha(archive) != digest:
        run("curl.exe", "--fail", "--location", "--retry", "3", "--silent", "--show-error", url, "-o", archive)
    if sha(archive) != digest:
        raise RuntimeError(f"Official {key} archive checksum mismatch")
    root = work / key
    if root.exists():
        shutil.rmtree(root)
    root.mkdir()
    with zipfile.ZipFile(archive) as z:
        z.extractall(root)
    print(f"Verified {key} SHA-256 {digest}", flush=True)
    return root

def one(root, name):
    files = list(root.rglob(name))
    if len(files) != 1:
        raise RuntimeError(f"Expected exactly one {name} below {root}, got {files}")
    return files[0]

def export_names(dll):
    # Read the PE32+ export name table directly, independent of dumpbin's
    # localized formatting, inline aliases and symbol annotations.
    data = dll.read_bytes()
    def u16(o): return struct.unpack_from("<H", data, o)[0]
    def u32(o): return struct.unpack_from("<I", data, o)[0]
    pe = u32(0x3c)
    if data[:2] != b"MZ" or data[pe:pe+4] != b"PE\0\0" or u16(pe+4) != 0x8664 or u16(pe+24) != 0x20b:
        raise RuntimeError("Expected x64 PE32+ official OBS DLL")
    opt = pe+24
    section = opt+u16(pe+20)
    sections = [(u32(o+12), u32(o+16), u32(o+20)) for o in range(section,section+40*u16(pe+6),40)]
    def offset(rva,size=1):
        for address, length, raw in sections:
            if rva >= address and rva-address+size <= length and raw+rva-address+size <= len(data):
                return raw+rva-address
        raise RuntimeError(f"OBS PE invalid export RVA {rva:#x}")
    directory = offset(u32(opt+112),40)
    count = u32(directory+24)
    if not 0 < count < 100000:
        raise RuntimeError("Unexpected OBS export count")
    names = offset(u32(directory+32), count*4)
    exports = []
    for i in range(count):
        o = offset(u32(names+4*i))
        end = data.index(b"\x00",o,min(len(data),o+4096))
        name = data[o:end].decode("ascii")
        if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*",name):
            exports.append(name)
    return sorted(set(exports))

def import_library(dll, work):
    # Real export names from the hash-verified official release DLL, never a
    # fabricated import ABI. x64 uses undecorated C symbols.
    exports = export_names(dll)
    for needed in ["obs_startup", "obs_open_module", "obs_register_source_s", "gs_texture_create", "obs_source_create"]:
        if needed not in exports:
            raise RuntimeError(f"Actual OBS runtime export absent: {needed}")
    definition = work / "obs.def"
    definition.write_text("LIBRARY obs.dll\nEXPORTS\n" + "\n".join(exports) + "\n", encoding="ascii")
    library = work / "obs.lib"
    run("lib", "/NOLOGO", "/MACHINE:X64", f"/DEF:{definition}", f"/OUT:{library}")
    print(f"Generated genuine OBS import library from {len(exports)} runtime exports", flush=True)
    return library

def stage(work, source, obs, zlib, electron, compiled, kit):
    if kit.exists():
        shutil.rmtree(kit)
    kit.mkdir()
    plugin = kit / "plugin" / PLUGIN
    (plugin / "data").mkdir(parents=True)
    dll = one(compiled, PLUGIN + ".dll")
    shutil.copy2(dll, plugin / dll.name)
    (plugin / "data" / "README.txt").write_text("Overlay Studio native mirror experiment, OBS 33.0.3 x64.\n")
    payload = {p.relative_to(plugin).as_posix(): sha(p) for p in plugin.rglob("*") if p.is_file()}
    manifest = {"identity": PLUGIN, "obsVersion": "33.0.3", "architecture": "x64", "sourceCommit": os.environ.get("GITHUB_SHA", "local"), "files": payload}
    (plugin / "manifest.json").write_text(json.dumps(manifest, indent=2)+"\n", encoding="utf8")
    for p in ["Install.cmd", "Uninstall.cmd", "install.ps1", "Start Test Sender.cmd", "Start Offset Test.cmd", "README.txt"]:
        shutil.copy2(HERE / p, kit / p)
    # The actual canonical renderer, same Electron version as Studio.
    shutil.copytree(electron, kit / "sender")
    app = kit / "app"
    for folder in ["js", "css"]:
        shutil.copytree(REPO / folder, app / folder)
    for relative in ["desktop/overlay-raster.cjs", "desktop/overlay-media.cjs", "experiments/presentation/mirror-demo.cjs", "experiments/presentation/frame.cjs"]:
        dst = app / relative
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(REPO / relative, dst)
    # Corresponding original plugin source and zlib source; upstream OBS is not
    # redistributed, and its exact source/runtime provenance is documented.
    src = kit / "source"
    src.mkdir()
    exp = src / "experiments" / "presentation"
    win = exp / "windows"
    win.mkdir(parents=True)
    for filename in ["obs-source.cpp", "wire.hpp", "mirror-session.hpp", "obs-smoke.cpp", "fixture-server.hpp", "session-test.cpp"]:
        shutil.copy2(HERE.parent / filename, exp / filename)
    for filename in ["CMakeLists.txt", "build-kit.py", "install.ps1", "Install.cmd", "Uninstall.cmd", "Start Test Sender.cmd", "Start Offset Test.cmd", "README.txt", "sender-test.cjs", "install-test.ps1"]:
        shutil.copy2(HERE / filename, win / filename)
    for folder in ["js", "css", "desktop", "experiments"]:
        shutil.copytree(app / folder, src / folder, dirs_exist_ok=True)
    shutil.copy2(REPO / "LICENSE", src / "LICENSE-Studio.txt")
    shutil.copy2(source / "COPYING", src / "LICENSE-OBS-GPL-2.txt")
    shutil.copy2(work / "zlib.zip", src / "zlib-1.4-source.zip")
    (src / "provenance.json").write_text(json.dumps({"obsCommit": OBS_COMMIT, "obsSource": "https://github.com/obsproject/obs-studio/tree/"+OBS_COMMIT, "inputs": ASSETS, "pluginCommit": manifest["sourceCommit"]}, indent=2)+"\n")
    print("Staged exact plugin DLL SHA-256", payload[dll.name], flush=True)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--obs-source", required=True, type=Path)
    parser.add_argument("--work", required=True, type=Path)
    parser.add_argument("--kit", required=True, type=Path)
    args = parser.parse_args()
    source, work, kit = args.obs_source.resolve(), args.work.resolve(), args.kit.resolve()
    version = run("git", "-C", source, "rev-parse", "HEAD", capture_output=True, text=True).stdout.strip()
    if version != OBS_COMMIT:
        raise RuntimeError("OBS source must be the exact upstream 33.0.3 commit")
    work.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
        obs, zlib_archive, electron = list(ex.map(lambda key: download(key, work), ("obs", "zlib", "electron")))
    zlib = one(zlib_archive, "zlib.h").parent
    runtime = one(obs, "obs.dll")
    if not (runtime.parent / "obs64.exe").exists():
        raise RuntimeError("Expected official OBS x64 runtime next to obs64.exe")
    lib = import_library(runtime, work)
    compiled = work / "build"
    run("cmake", "-S", HERE, "-B", compiled, "-G", "Visual Studio 18 2026", "-A", "x64", f"-DOBS_SOURCE={source}", f"-DOBS_IMPORT={lib}", f"-DOBS_RUNTIME={runtime}", f"-DZLIB_SOURCE={zlib}")
    run("cmake", "--build", compiled, "--config", "Release", "--parallel", "4")
    dll, smoke, test = [one(compiled, filename) for filename in (PLUGIN+".dll", "obs-smoke.exe", "session-test.exe")]
    run(test, timeout=30)
    # The loader finds obs.dll from the EXE folder; no host-installed OBS or
    # guessed library is used. The official runtime remains isolated to CI.
    test_exe = runtime.parent / smoke.name
    shutil.copy2(smoke, test_exe)
    run(test_exe, dll, "--headless", cwd=runtime.parent, timeout=35)
    stage(work, source, obs, zlib, electron, compiled, kit)
    (work / "obs-root.txt").write_text(str(runtime.parent.parent.parent), encoding="utf8")
    print("PASS: verified OBS 33.0.3 Windows module and isolated test kit staging", flush=True)

if __name__ == "__main__":
    main()
