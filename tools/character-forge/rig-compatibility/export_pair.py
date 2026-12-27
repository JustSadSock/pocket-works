"""Create a Form II diagnostic GLB while preserving the archived MakeHuman rig and clips byte-for-byte."""
import argparse,json,struct,hashlib,copy
from pathlib import Path
import numpy as np
p=argparse.ArgumentParser();p.add_argument('--source-dir',type=Path,required=True);p.add_argument('--form-dir',type=Path,required=True);p.add_argument('--out-dir',type=Path,required=True);args=p.parse_args()
SRC=args.source_dir/'makehuman-base.glb';SRCJSON=args.source_dir/'makehuman-base.json';NPZ=args.form_dir/'authored-editable.npz';OUT=args.out_dir;OUT.mkdir(parents=True,exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(SRC.read_bytes())=='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd'
assert sha(NPZ.read_bytes())=='60296b884fe2789608050a809565cb3a403db7d1b8b668aec22cce3207fe52bf'
assert sha((args.form_dir/'authored-static.glb').read_bytes())=='44aaa3ea653403c06d0412c8ba9cd577302de045ee3f6e4c949c3dd9b878dc50'
b=SRC.read_bytes();assert struct.unpack_from('<III',b)==(0x46546c67,2,len(b))
jl=struct.unpack_from('<I',b,12)[0];doc=json.loads(b[20:20+jl]);raw0=b[28+jl:];original_doc=copy.deepcopy(doc)
meshnode=next(i for i,n in enumerate(doc['nodes']) if 'skin' in n);prim=doc['meshes'][doc['nodes'][meshnode]['mesh']]['primitives'][0];attrs=prim['attributes']
npz=np.load(NPZ);v=np.asarray(npz['formII'],dtype='<f4');n=np.asarray(npz['normals'],dtype='<f4');f=np.asarray(npz['faces'],dtype=np.uint32)
assert v.shape==(13380,3) and n.shape==v.shape and f.shape==(26756,3)
def view_range(i):
 a=doc['accessors'][i];q=doc['bufferViews'][a['bufferView']];assert q.get('byteStride') is None and not a.get('sparse');return q.get('byteOffset',0)+a.get('byteOffset',0),q['byteLength']
po,pl=view_range(attrs['POSITION']);no,nl=view_range(attrs['NORMAL']);assert pl==v.nbytes and nl==n.nbytes and po+pl<=len(raw0) and no+nl<=len(raw0) and (po+pl<=no or no+nl<=po)
source_json=json.loads(SRCJSON.read_text());source_pos=np.array(source_json['parts'][0]['positions'],dtype='<f4').reshape(-1,3);source_norm=np.array(source_json['parts'][0]['normals'],dtype='<f4').reshape(-1,3)
assert np.array_equal(np.frombuffer(raw0[po:po+pl],dtype='<f4').reshape(-1,3),source_pos)
assert np.array_equal(np.frombuffer(raw0[no:no+nl],dtype='<f4').reshape(-1,3),source_norm)
raw=bytearray(raw0);raw[po:po+pl]=v.tobytes();raw[no:no+nl]=n.tobytes()
# Keep glTF POSITION bounds truthful after replacing geometry. No other document data changes.
doc['accessors'][attrs['POSITION']]['min']=v.min(axis=0).tolist();doc['accessors'][attrs['POSITION']]['max']=v.max(axis=0).tolist()
if 'min' in doc['accessors'][attrs['NORMAL']]:doc['accessors'][attrs['NORMAL']]['min']=n.min(axis=0).tolist()
if 'max' in doc['accessors'][attrs['NORMAL']]:doc['accessors'][attrs['NORMAL']]['max']=n.max(axis=0).tolist()
jchunk=json.dumps(doc,separators=(',',':'),allow_nan=False).encode();jchunk+=b' '*(-len(jchunk)%4);binchunk=bytes(raw);binchunk+=b'\0'*(-len(binchunk)%4)
new=struct.pack('<III',0x46546c67,2,12+8+len(jchunk)+8+len(binchunk))+struct.pack('<II',len(jchunk),0x4e4f534a)+jchunk+struct.pack('<II',len(binchunk),0x004e4942)+binchunk
assert struct.unpack_from('<III',new)==(0x46546c67,2,len(new))
newjl=struct.unpack_from('<I',new,12)[0];ndoc=json.loads(new[20:20+newjl]);nraw=new[28+newjl:]
assert np.array_equal(np.frombuffer(nraw[po:po+pl],dtype='<f4').reshape(-1,3),v)
assert np.array_equal(np.frombuffer(nraw[no:no+nl],dtype='<f4').reshape(-1,3),n)
keep=np.ones(len(raw0),bool);keep[po:po+pl]=False;keep[no:no+nl]=False
assert np.frombuffer(raw0,dtype=np.uint8)[keep].tobytes()==np.frombuffer(nraw,dtype=np.uint8)[:len(raw0)][keep].tobytes()
# All rig and animation structures remain byte-equivalent at JSON-object level.
for key in ['skins','nodes','animations','materials','textures','images','samplers','bufferViews','buffers']: assert ndoc.get(key)==original_doc.get(key)
for i,(before,after) in enumerate(zip(original_doc['accessors'],ndoc['accessors'])):
 if i==attrs['POSITION']:
  assert {k:v for k,v in before.items() if k not in ['min','max']}=={k:v for k,v in after.items() if k not in ['min','max']}
 elif i==attrs['NORMAL']:
  assert {k:v for k,v in before.items() if k not in ['min','max']}=={k:v for k,v in after.items() if k not in ['min','max']}
 else:assert before==after,i
assert set(original_doc)==set(ndoc)
for key in original_doc:
 if key!='accessors':assert original_doc[key]==ndoc[key],key
assert ndoc['accessors'][attrs['POSITION']]['min']==v.min(0).tolist() and ndoc['accessors'][attrs['POSITION']]['max']==v.max(0).tolist()
(OUT/'source-original-animated.glb').write_bytes(b);(OUT/'human-form-ii-animated.glb').write_bytes(new)
receipt={'sourceSha256':sha(b),'formIIAnimatedSha256':sha(new),'sourceBytes':len(b),'formIIBytes':len(new),'replacedAccessors':{'POSITION':{'byteOffset':po,'byteLength':pl},'NORMAL':{'byteOffset':no,'byteLength':nl}},'jsonChanges':['POSITION accessor min/max updated to Form II bounds'],'onlyBinaryRangesChanged':['POSITION','NORMAL'],'unchanged':{'jointHierarchy':True,'skin':True,'inverseBindMatrices':True,'JOINTS_0/1':True,'WEIGHTS_0/1':True,'UV':True,'materials':True,'idleAnimation':True,'walkAnimation':True},'rigCorrection':'none; original rig and inverse binds retained exactly','scope':'paired diagnostic GLBs only; original archived MakeHuman idle/walk; no production admission'}
(OUT/'animated-export-receipt.json').write_text(json.dumps(receipt,indent=2));print(json.dumps(receipt,indent=2))
