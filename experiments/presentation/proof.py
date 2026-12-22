"""A deliberately isolated live-presentation proof; no application or OBS install changes.

Requires Python Playwright, Pillow, Chromium (pass --chromium), C++17 and zlib.
All capture, frames and temporary binaries remain outside the repository.
"""
import argparse
import base64
import io
import os
from pathlib import Path
import socket
import struct
import subprocess
import tempfile
import time
import zlib


ROOT = Path(__file__).resolve().parents[2]
WIDTH, HEIGHT = 1920, 1080

def packet(seq, width, height, raw):
    assert len(raw) == width * height * 4
    payload = zlib.compress(raw, 1)
    crc = zlib.crc32(raw)
    return struct.pack("!4s5I", b"OSP1", width, height, seq, len(payload), crc) + payload, crc

def start_receiver(binary):
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.bind(("127.0.0.1", 0))
    server.listen(1)
    server.settimeout(5)
    child = subprocess.Popen([str(binary), str(server.getsockname()[1])],
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    try:
        peer, _ = server.accept()
        peer.settimeout(5)
        return child, peer
    except BaseException:
        child.kill()
        child.communicate()
        raise
    finally:
        server.close()

def exchange(binary, frames):
    child, peer = start_receiver(binary)
    sizes, durations = [], []
    try:
        with peer:
            for seq, (width, height, raw) in enumerate(frames, 1):
                start = time.perf_counter()
                wire, crc = packet(seq, width, height, raw)
                peer.sendall(wire)
                assert child.stdout.readline().strip() == f"{seq} {width} {height} {crc}", "native frame mismatch"
                sizes.append(len(wire))
                durations.append(time.perf_counter() - start)
            peer.shutdown(socket.SHUT_WR)
        assert child.wait(timeout=5) == 0, child.stderr.read()
    finally:
        if child.poll() is None:
            child.kill()
            child.wait(timeout=5)
        child.communicate()
    return sizes, durations

def reject(binary, wire, message, preceding=None):
    child, peer = start_receiver(binary)
    try:
        with peer:
            if preceding:
                prior, crc = preceding
                peer.sendall(prior)
                assert child.stdout.readline().strip() == f"1 16 16 {crc}"
            peer.sendall(wire)
            peer.shutdown(socket.SHUT_WR)
        out, err = child.communicate(timeout=5)
        assert child.returncode != 0 and not out.strip() and message in err, (out, err)
    finally:
        if child.poll() is None:
            child.kill()
            child.communicate()

def protocol_checks(binary):
    raw = bytes([240, 30, 20, 128]) * 256
    valid, crc = packet(1, 16, 16, raw)
    reject(binary, b"BAD!" + valid[4:], "bad magic")
    reject(binary, valid[:4] + struct.pack("!I", 9000) + valid[8:], "invalid dimensions")
    reject(binary, valid[:16] + struct.pack("!I", 99999999) + valid[20:], "invalid compressed size")
    reject(binary, valid[:-1], "truncated frame")
    reject(binary, valid[:20] + struct.pack("!I", crc ^ 1) + valid[24:], "checksum mismatch")
    payload = valid[24:] + b"extra"
    reject(binary, valid[:16] + struct.pack("!I", len(payload)) + valid[20:24] + payload, "invalid compressed frame")
    reject(binary, valid, "stale sequence", (valid, crc))
    # Each connection is its own isolated source/session. Restarting at seq 1
    # cannot inherit another connection's dimensions, sequence or old frame.
    exchange(binary, [(16, 16, raw), (8, 8, bytes(8*8*4))])
    exchange(binary, [(16, 16, raw)])
    print("Protocol: exact CRC/size, stale/invalid/truncated/trailing data rejected; independent reconnect and resolution change", flush=True)

def capture(page):
    from PIL import Image
    start = time.perf_counter()
    screen = page.screenshot(omit_background=True, timeout=15000)
    image = Image.open(io.BytesIO(screen)).convert("RGBA")
    assert image.size == (WIDTH, HEIGHT)
    return image, time.perf_counter() - start

def near(pixel, target, tolerance=2):
    assert all(abs(a-b)<=tolerance for a,b in zip(pixel,target)), (pixel,target)

def build_video(work):
    video = work/"sample.webm"
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "lavfi",
                    "-i", "testsrc2=size=320x180:rate=30", "-t", "2", "-an",
                    "-c:v", "libvpx", "-deadline", "realtime", "-y", str(video)], check=True)
    return "data:video/webm;base64,"+base64.b64encode(video.read_bytes()).decode("ascii")

def browser_frames(chromium, work):
    from playwright.sync_api import sync_playwright
    frames, timings = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chromium, args=["--no-sandbox","--disable-gpu","--single-process"])
        page = browser.new_page(viewport={"width":WIDTH,"height":HEIGHT}, device_scale_factor=1)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/*", lambda route: route.abort() if route.request.url.startswith(("http://","https://")) else route.continue_())
        # This is an in-memory projection of the actual canonical Studio
        # renderer, not an exported overlay or a screenshot of editor chrome.
        page.set_content('<html><head></head><body style="margin:0;background:transparent;overflow:hidden"><div id="stage" style="position:absolute;inset:0;overflow:hidden"></div></body></html>')
        for css in ("effects.css","bundled-fonts.css"):
            page.add_style_tag(path=str(ROOT/"css"/css))
        for js in ("effects.js","presets.js","overlay-model.js","overlay-render.js"):
            page.add_script_tag(path=str(ROOT/"js"/js))
        page.evaluate("""source=>{
          const m=OverlayModel, d=m.create('blank');
          d.layers=[
            m.layer('rectangle',{id:'red',x:64,y:64,w:240,h:160,fill:'#ff0000',radius:0}),
            m.layer('rectangle',{id:'half',x:416,y:64,w:240,h:160,fill:'#00ff00',radius:0,opacity:50}),
            m.layer('text',{id:'label',x:80,y:400,w:640,h:100,text:'Overlay Studio',fill:'#ffffff',size:64}),
            m.layer('video',{id:'clip',x:1200,y:500,w:320,h:180,source})
          ];
          window.proofDoc=m.normalize(d);
          window.proofRender=()=>renderOverlayDocument(document.getElementById('stage'),proofDoc,false,new Map(),true);
          proofRender();
        }""", build_video(work))
        page.wait_for_function("document.querySelector('video')?.readyState >= 2", timeout=15000)
        page.evaluate("document.fonts.ready")
        page.evaluate("""async()=>{const v=document.querySelector('video');v.pause();v.currentTime=.25;await new Promise(r=>v.addEventListener('seeked',r,{once:true}));window.firstVideo=v;}""")
        initial, seconds = capture(page)
        near(initial.getpixel((100,100)), (255,0,0,255))
        near(initial.getpixel((500,100)), (0,255,0,128))
        assert initial.getpixel((1880,1040))[3] == 0
        assert initial.getpixel((1250,550))[3] == 255
        frames.append((WIDTH,HEIGHT,initial.tobytes()));timings.append(seconds)
        # Movement in the document, not a file save, changes the clean feed.
        page.evaluate("""()=>{proofDoc.layers[0].x=800;proofRender();if(document.querySelector('video')!==window.firstVideo)throw Error('video replaced');}""")
        changed, seconds = capture(page)
        assert changed.getpixel((100,100))[3] == 0
        near(changed.getpixel((850,100)), (255,0,0,255))
        near(changed.getpixel((500,100)), (0,255,0,128))
        frames.append((WIDTH,HEIGHT,changed.tobytes()));timings.append(seconds)
        page.evaluate("""async()=>{const v=document.querySelector('video');v.pause();v.currentTime=1.25;await new Promise(r=>v.addEventListener('seeked',r,{once:true}));}""")
        playing,seconds=capture(page)
        assert playing.crop((1200,500,1520,680)).tobytes()!=changed.crop((1200,500,1520,680)).tobytes()
        frames.append((WIDTH,HEIGHT,playing.tobytes()));timings.append(seconds)
        # The published file is an independent output, not a link in the
        # live path. Verify its own static art at the same document positions.
        page.add_script_tag(path=str(ROOT/"js"/"source-bundle.js"))
        published=page.evaluate("exportVisualOverlay(proofDoc)")
        offline=browser.new_page(viewport={"width":WIDTH,"height":HEIGHT},device_scale_factor=1)
        offline.set_content(published)
        preview,_=capture(offline)
        assert preview.getpixel((100,100))[3]==0
        near(preview.getpixel((850,100)),(255,0,0,255))
        near(preview.getpixel((500,100)),(0,255,0,128))
        offline.close()
        assert not errors, errors
        browser.close()
    print("Canonical renderer: opaque red moves in native coordinates, 50% alpha green, transparent margin, decoded video and independent HTML export", flush=True)
    return frames,timings

def stats(name, sizes, timings):
    mean_ms=1000*sum(timings)/len(timings)
    rate=sum(sizes)/len(sizes)*8*60/1_000_000
    print(f"{name}: mean wire {sum(sizes)/len(sizes)/1024:.1f} KiB; mean compression+loopback+native decode/checksum {mean_ms:.2f} ms; hypothetical 60 fps {rate:.1f} Mbit/s, not measured LAN", flush=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--protocol-only", action="store_true")
    parser.add_argument("--receiver", required=True, type=Path)
    args=parser.parse_args()
    binary=args.receiver.resolve()
    protocol_checks(binary)
    if args.protocol_only:
        return
    if not args.chromium:
        parser.error("--chromium is required for the browser projection proof")
    with tempfile.TemporaryDirectory(prefix="overlay-presentation-") as temp:
        frames,timings=browser_frames(args.chromium,Path(temp))
    print(f"Real browser screenshot mean {1000*sum(timings)/len(timings):.2f} ms (not Electron paint or sustained capture)", flush=True)
    stats("Actual 1080p graphics+video",*exchange(binary,frames*12))
    # Deliberate incompressible upper bound, not typical overlay footage.
    noise=os.urandom(WIDTH*HEIGHT*4)
    stats("1080p entropy stress",*exchange(binary,[(WIDTH,HEIGHT,noise)]*3))
    print("PASS: independently captured RGBA frames sent as binary TCP, never HTML or media bytes; no OBS plugin/hardware claim",flush=True)

if __name__=="__main__":
    main()
