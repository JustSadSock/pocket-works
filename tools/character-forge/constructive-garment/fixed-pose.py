"""Exact archived shape and corrected 12 weights. Fixed static native diagnostic, never a production pose."""
import sys,json,hashlib,struct,copy
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
from PIL import Image,ImageDraw,ImageFont
here=Path(__file__).resolve().parent;sys.path.insert(0,str(here.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parent/'authored-mesh'))
from audit import glb_data,posed,render
from collision import classify
src,control,out=map(Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
source=src/'makehuman-base.glb';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(source)=='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd'
b=source.read_bytes();ln=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+ln]);bb=bytearray(b[28+ln:]);original=glb_data(source);_,V,F,J,W,_,_=original[0][0];names=[g['nodes'][i]['name'] for i in g['skins'][0]['joints']];by={s:i for i,s in enumerate(names)}
c=json.loads((control/'pose-input.json').read_text());wn=np.array(c['weights8']).reshape(-1,8).astype('float32');assert np.array_equal(J,np.array(c['joints8']).reshape(-1,8));assert np.count_nonzero(np.any(abs(wn-W)>1e-7,axis=1))==12
a=g['meshes'][0]['primitives'][0]['attributes']
for k,name in enumerate(['WEIGHTS_0','WEIGHTS_1']):
 A=g['accessors'][a[name]];B=g['bufferViews'][A['bufferView']];off=B.get('byteOffset',0)+A.get('byteOffset',0);assert B.get('byteStride',16)==16;bb[off:off+len(V)*16]=wn[:,k*4:k*4+4].astype('<f4').tobytes()
for side,s in [('L',1),('R',-1)]:
 for name,axis,deg in [('upperarm01','z',-s*25),('lowerarm01','x',25)]:g['nodes'][g['skins'][0]['joints'][by[name+'.'+side]]]['rotation']=R.from_euler(axis,deg,degrees=True).as_quat().tolist()
g['animations']=[];g['extras']['approval']='research-only fixed pose diagnostic';g['buffers'][0]['byteLength']=len(bb)
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);bb+=b'\0'*(-len(bb)%4);p=out/'fixed-pose.glb';p.write_bytes(struct.pack('<III',0x46546c67,2,28+len(j)+len(bb))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(bb),0x004e4942)+bb)
d=glb_data(p);assert np.array_equal(d[0][0][1],V) and np.array_equal(d[0][0][2],F) and np.array_equal(d[0][0][3],J) and np.array_equal(d[0][0][4],wn)
q=posed(d,'rest',0)[0][0];e=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),axis=0);L=np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1);e=e[L>1e-6];L=L[L>1e-6];rat=np.linalg.norm(q[e[:,0]]-q[e[:,1]],axis=1)/L
_,pairs=classify(q,F,len(V),len(F));_,basepairs=classify(V,F,len(V),len(F));delta=sorted(set(map(tuple,pairs))-set(map(tuple,basepairs)));np.savez_compressed(out/'fixed-pose-raw.npz',trianglePairs=np.array(pairs).reshape(-1,2),bindPairs=np.array(basepairs).reshape(-1,2),edges=e,stretch=rat)
def family(s):
 for k,pattern in [('arm','upperarm'),('elbow','lowerarm'),('hand','finger'),('hand','wrist'),('shoulder','shoulder'),('shoulder','clavicle'),('neck','neck'),('head','head'),('leg','upperleg'),('knee','lowerleg'),('foot','foot'),('foot','toe')]:
  if pattern in s:return k+('.'+s[-1] if s.endswith(('.L','.R')) else '')
 return 'trunk/other'
reg=np.array([family(names[i]) for i in J[np.arange(len(J)),wn.argmax(1)]]);regions={}
for k in sorted(set(reg)):
 z=rat[(reg[e[:,0]]==k)|(reg[e[:,1]]==k)];regions[k]={'edges':len(z),'max':float(z.max()),'p95':float(np.percentile(z,95))}
receipt={'maxStretch':float(rat.max()),'globalP95':float(np.percentile(rat,95)),'over':int((rat>1.6).sum()),'collapsed':int((rat<.1).sum()),'selfPairs':len(pairs),'bindPairs':len(basepairs),'newPairs':len(delta),'newPairIds':delta,'regions':regions,'gate':bool(rat.max()<=1.6 and max(z['p95'] for z in regions.values())<=1.15 and not len(pairs) and not (rat<.1).any()),'sourceSha':sha(source),'nativeSha':sha(p),'scope':'fixed static native pose, dominant-joint incident edge regions; existing strict classifier; no pose adopted'}
(out/'fixed-pose.json').write_text(json.dumps(receipt,indent=2));print(receipt)
im=Image.new('RGB',(2048,1088),(245,243,237));dr=ImageDraw.Draw(im)
for i,(label,x) in enumerate([('Original bind',original),('Fixed diagnostic (rejected)',d)]):
 dr.text((8,i*544+5),label,fill=(25,25,25),font=ImageFont.load_default(size=18))
 for k,a in enumerate([0,np.pi/2,np.pi,.62]):im.paste(render(x,'rest',0,a,N=512,height=1.95,center=(0,.9,0)),(k*512,i*544+32))
im.save(out/'fixed-pose.png')
