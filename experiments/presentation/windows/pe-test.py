"""Bounded x64 PE export name table regression, no dependency on dumpbin output."""
import importlib.util, pathlib, struct, tempfile
spec = importlib.util.spec_from_file_location("build_kit", pathlib.Path(__file__).with_name("build-kit.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
data = bytearray(1024)
def u16(off,value): struct.pack_into("<H",data,off,value)
def u32(off,value): struct.pack_into("<I",data,off,value)
data[:2] = b"MZ"; u32(0x3c,0x80)
data[0x80:0x84] = b"PE\0\0"; u16(0x84,0x8664); u16(0x86,1); u16(0x94,0xf0)
opt=0x98; u16(opt,0x20b); u32(opt+112,0x1000)
section=opt+0xf0; u32(section+12,0x1000); u32(section+16,0x200); u32(section+20,0x200)
u32(0x200+24,2); u32(0x200+32,0x1040); u32(0x240,0x1060); u32(0x244,0x1080)
data[0x260:0x260+len(b"obs_startup\0")]=b"obs_startup\0"; data[0x280:0x280+len(b"gs_texture_create\0")]=b"gs_texture_create\0"
with tempfile.TemporaryDirectory() as temp:
    f=pathlib.Path(temp)/"obs.dll"; f.write_bytes(data)
    assert module.export_names(f)==["gs_texture_create","obs_startup"]
    u16(0x84,0x14c); f.write_bytes(data)
    try: module.export_names(f)
    except RuntimeError: pass
    else: raise AssertionError("Accepted non-x64 PE")
print("PASS: real-format PE export name parser and x64 guard")
