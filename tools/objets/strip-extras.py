import struct,json,sys
for p in sys.argv[1:]:
    d=open(p,'rb').read()
    l=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+l]); rest=d[20+l:]
    for m in j.get('meshes',[]): m.pop('extras',None)
    for n in j.get('nodes',[]): n.pop('extras',None)
    js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
    out=struct.pack('<III',0x46546C67,2,12+8+len(js)+len(rest))+struct.pack('<II',len(js),0x4E4F534A)+js+rest
    open(p,'wb').write(out); print(p.split('/')[-1], len(out)//1024,'KB')
