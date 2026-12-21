"""Lecture simple d'un .glb (tableaux numpy, image intégrée), pour hd.py."""
import json,struct,numpy as np
CT={5126:np.float32,5123:np.uint16,5121:np.uint8,5125:np.uint32,5122:np.int16,5120:np.int8}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Glb:
    def __init__(s,f):
        b=open(f,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+jl])
        o=20+jl; L=struct.unpack('<I',b[o:o+4])[0]; s.BIN=b[o+8:o+8+L]
    def acc(s,i):
        a=s.j['accessors'][i]; bv=s.j['bufferViews'][a['bufferView']]; dt=np.dtype(CT[a['componentType']]); n=NC[a['type']]
        st=bv.get('byteOffset',0)+a.get('byteOffset',0); stride=bv.get('byteStride',0)
        if stride and stride!=dt.itemsize*n:
            raw=np.frombuffer(s.BIN,np.uint8,a['count']*stride,st).reshape(a['count'],stride)[:,:dt.itemsize*n]
            arr=np.frombuffer(raw.tobytes(),dt).reshape(a['count'],n)
        else: arr=np.frombuffer(s.BIN,dt,a['count']*n,st).reshape(a['count'],n)
        if a.get('normalized'): arr=arr.astype(np.float32)/np.iinfo(dt).max
        return arr
    def image(s,k=0):
        import io; from PIL import Image
        bv=s.j['bufferViews'][s.j['images'][k]['bufferView']]; o=bv.get('byteOffset',0)
        return Image.open(io.BytesIO(s.BIN[o:o+bv['byteLength']]))
