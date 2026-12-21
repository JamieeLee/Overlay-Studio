"""Independent stored/deflated OpenRaster fixture for Node and Electron."""
import base64,io,struct,zipfile,zlib,sys
def chunk(key,data):
    return struct.pack(">I",len(data))+key+data+struct.pack(">I",zlib.crc32(key+data))
def png():
    header=struct.pack(">IIBBBBB",32,16,8,6,0,0,0)
    pixels=(b'\x00'+bytes([12,185,120,255])*32)*16
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',header)+chunk(b'IDAT',zlib.compress(pixels))+chunk(b'IEND',b'')
xml='''<image w="640" h="360" version="0.0.6"><stack>
<stack name="Outer" visibility="hidden"><stack name="Inner" isolation="auto">
<layer src="data/a.png" name="Title" x="-12" y="34" opacity=".43" edit-locked="true"/>
<layer src="data/a.png" name="Line" x="4" y="17"/></stack></stack>
<layer src="data/b.png" name="Backdrop"/></stack></image>'''
case=sys.argv[1] if len(sys.argv)>1 else ''
if case=='mask':xml=xml.replace('name="Line"','name="Line" composite-op="svg:plus"')
if case=='depth':xml=xml.replace('<stack>','<stack>'*22).replace('</stack></image>','</stack>'*22+'</image>')
out=io.BytesIO()
with zipfile.ZipFile(out,'w') as z:
    z.writestr('mimetype','image/openraster')
    z.writestr('stack.xml',xml,zipfile.ZIP_DEFLATED)
    z.writestr('data/a.png',png(),zipfile.ZIP_DEFLATED)
    z.writestr('data/b.png',png())
print(base64.b64encode(out.getvalue()).decode())
