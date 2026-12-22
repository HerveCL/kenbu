import sys,json,struct,io,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
f,o=sys.argv[1:3];b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=memoryview(b)[28+n:]
T={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8};N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def acc(i):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];s=v.get('byteOffset',0)+a.get('byteOffset',0);k=N[a['type']]
  return np.frombuffer(B,T[a['componentType']],a['count']*k,s).reshape(-1,k)
ps=[p for m in j['meshes'] for p in m['primitives']];p=ps[0];a=p['attributes'];m=j['materials'][p['material']]
def img(t,name):
  im=j['images'][j['textures'][t['index']]['source']];v=j['bufferViews'][im['bufferView']];s=v.get('byteOffset',0);im=Image.open(io.BytesIO(B[s:s+v['byteLength']])).convert('RGB');z=im.size;im.resize((2048,2048),Image.LANCZOS).save(o+name,quality=93);return z
P=acc(a['POSITION']);U=acc(a['TEXCOORD_0']);P.tofile(o+'.pos');U.astype(np.float32).tofile(o+'.uv');acc(a['NORMAL']).tofile(o+'.nor') if 'NORMAL' in a else 0
I=acc(p['indices']).ravel().astype(np.uint32) if 'indices' in p else np.arange(len(P),dtype=np.uint32);I.tofile(o+'.idx')
print(o,len(ps),len(P),len(I)//3,list(a),img(m['pbrMetallicRoughness']['baseColorTexture'],'.jpg'),img(m['normalTexture'],'-n.jpg') if 'normalTexture' in m else 'sans relief',flush=True)
