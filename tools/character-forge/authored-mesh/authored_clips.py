"""Decode all joint tracks in a final multi-clip GLB for scoped external evidence.
The frozen source decoder and runtime implementation are not modified.
"""
from lower_depth import *
def load_authored_clips(path):
 data=decode(path);g=data[3];blob=Path(path).read_bytes();njson=struct.unpack_from('<I',blob,12)[0];binary=blob[28+njson:]
 def rd(i):
  a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];width={'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']];assert a['componentType']==5126 and not a.get('sparse') and v.get('byteStride',width*4)==width*4
  return np.frombuffer(binary,dtype='<f4',count=a['count']*width,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],width)
 for a in g['animations']:
  rot={};tr={}
  for c in a['channels']:
   j=c['target']['node'];s=a['samplers'][c['sampler']];assert s.get('interpolation','LINEAR')=='LINEAR'
   if j>=len(J):continue
   ts=rd(s['input']).ravel();v=rd(s['output'])
   if c['target']['path']=='rotation':rot[j]=(ts,Slerp(ts,R.from_quat(v)))
   elif c['target']['path']=='translation':tr[j]=(ts,v)
   else:raise ValueError('Unsupported source channel')
  assert set(rot)==set(range(len(J)));clips[a['name']]=(rot,tr)
 return data
