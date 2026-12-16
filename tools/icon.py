"""Generate a 256px PNG and Windows ICO for the purple/mint Overlay Studio mark, no dependencies."""
from pathlib import Path
import struct, zlib, math
root=Path(__file__).resolve().parent.parent/'desktop'
root.mkdir(exist_ok=True)
N=256
def rounded(x,y,x0,y0,x1,y1,r):
    dx=max(x0+r-x,0,x-(x1-r));dy=max(y0+r-y,0,y-(y1-r))
    return x0<=x<=x1 and y0<=y<=y1 and dx*dx+dy*dy<=r*r
def segment(x,y,x0,y0,x1,y1,w):
    dx=x1-x0;dy=y1-y0
    t=max(0,min(1,((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy)))
    return (x-x0-t*dx)**2+(y-y0-t*dy)**2<=w*w
def inside(x,y):
    if not rounded(x,y,6,6,250,250,45):return (0,0,0,0)
    t=max(0,1-math.hypot(x-42,y-20)/300)
    color=(int(12+35*t),int(13+19*t),int(20+54*t),255)
    if not rounded(x,y,11,11,245,245,40):color=(121,94,181,255)
    # O, italic S and a mint divider, large enough for taskbar sizes.
    oval=((x-78)/34)**2+((y-123)/47)**2
    inner=((x-78)/23)**2+((y-123)/36)**2
    if oval<=1 and inner>=1:color=(248,248,253,255)
    if segment(x,y,121,176,143,74,5):color=(133,241,214,255)
    # Simplified italic S made of rounded, continuous strokes.
    points=[(209,84),(183,80),(168,88),(163,105),(174,117),(197,128),(203,141),(193,158),(175,166),(151,163)]
    for p,q in zip(points,points[1:]):
        if segment(x,y,*p,*q,10):color=(176,153,253,255)
    if rounded(x,y,43,201,213,209,4):color=(133,241,214,255)
    return color
raw=bytearray()
for y in range(N):
    raw.append(0)
    for x in range(N):
        samples=[inside(x+dx,y+dy) for dx,dy in ((.25,.25),(.75,.25),(.25,.75),(.75,.75))]
        raw.extend(round(sum(c[k] for c in samples)/4) for k in range(4))
def chunk(name,data):return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data)&0xffffffff)
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',N,N,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(bytes(raw),9))+chunk(b'IEND',b'')
(root/'icon.png').write_bytes(png)
(root/'icon.ico').write_bytes(struct.pack('<HHH',0,1,1)+struct.pack('<BBBBHHII',0,0,0,0,1,32,len(png),22)+png)
