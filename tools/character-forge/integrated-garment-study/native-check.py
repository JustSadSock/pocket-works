"""Actual GLB independent reference for animated tangent probes and raw fit diagnostics."""
import sys,json,struct
from pathlib import Path
import numpy as np
here=Path(__file__).resolve().parent;sys.path.insert(0,str(here.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parent/'authored-mesh'))
from audit import glb_data,posed
from collision import classify
out=Path(sys.argv[1]);src=Path(sys.argv[2]);b=(out/'garment.glb').read_bytes();ln=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+ln]);blob=b[28+ln:];d=glb_data(out/'garment.glb');art=glb_data(src/'v9-artisan.glb');orig=glb_data(src/'makehuman-base.glb');top=json.loads((out/'topology.json').read_text());physical=np.array(top['positions']);faces=np.array(top['faces']);n=top['outerCount'];maps=top['exportPhysicalIds']
def acc(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]);k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];return np.ndarray((a['count'],k),dtype=dt,buffer=blob,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*k),dt.itemsize)).copy()
assert np.array_equal(d[0][0][1],orig[0][0][1]);assert np.array_equal(d[0][0][3],orig[0][0][3]);assert np.array_equal(d[0][0][4],orig[0][0][4])
V0=np.concatenate([x[1] for x in d[0]]);F0=[];off=0;owner=[]
for k,x in enumerate(d[0]):F0.append(x[2]+off);owner.extend([k]*len(x[2]));off+=len(x[1])
F0=np.concatenate(F0);owner=np.array(owner);B=len(d[0][0][1]);BF=len(d[0][0][2]);E=np.unique(np.sort(np.r_[faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]],axis=1),axis=0);L=np.linalg.norm(physical[E[:,0]]-physical[E[:,1]],axis=1);rows=[];samples=[]
for action,phase in [('rest',0),('idle',0),('idle',.5),('walk',.25),('walk',.5),('walk',.75)]:
 r,t,_,_=d[1](action,phase);ar,at,_,_=art[1](action,phase);assert np.max(abs(r-ar))<1e-7 and np.max(abs(t-at))<1e-7
 vv,_=posed(d,action,phase);v=np.concatenate(vv);_,pairs=classify(v,F0,B,len(F0));pairs=np.array(pairs,dtype=int).reshape(-1,2);physicalPos=np.full_like(physical,np.nan);delta=0.
 for pp,ids in zip(vv[1:],maps):
  for x,k in zip(pp,ids):
   if np.isfinite(physicalPos[k]).all():delta=max(delta,float(np.linalg.norm(x-physicalPos[k])))
   else:physicalPos[k]=x
 assert np.isfinite(physicalPos).all() and delta<1e-7
 _,wp=classify(np.r_[vv[0],physicalPos],np.r_[d[0][0][2],faces+B],B,BF+len(faces));wp=np.array(wp,dtype=int).reshape(-1,2)
 ratio=np.linalg.norm(physicalPos[E[:,0]]-physicalPos[E[:,1]],axis=1)/L;thick=np.linalg.norm(physicalPos[n:]-physicalPos[:n],axis=1)*1000
 np.savez_compressed(out/('native-raw-'+action+'-'+str(phase)+'.npz'),exportPairs=pairs,weldedPairs=wp,edgeStretch=ratio,thicknessMm=thick)
 row={'action':action,'phase':phase,'nativePairs':len(pairs),'nativeBodyGarment':int(np.sum((owner[pairs[:,0]]==0)^(owner[pairs[:,1]]==0))),'nativeGarmentSelf':int(np.sum((owner[pairs[:,0]]>0)&(owner[pairs[:,1]]>0))),'weldedPairs':len(wp),'seamPositionDeltaMm':delta*1000,'maxStretch':float(ratio.max()),'p95':float(np.percentile(ratio,95)),'collapsed':int((ratio<.1).sum())};rows.append(row)
 ss=[]
 for k,p in enumerate(g['meshes'][0]['primitives'][1:],1):
  a=p['attributes'];normal=acc(a['NORMAL']);tan=acc(a['TANGENT']);part=d[0][k];js=part[3];ws=part[4];q=np.unique(np.r_[np.linspace(0,len(js)-1,24,dtype=int),np.argsort(ws[:,4:].sum(1))[-8:]]);M=(r[js[q]]*ws[q,:,None,None]).sum(1)
  ss.append({'name':part[0],'points':[{'index':int(i),'position':vv[k][i].tolist(),'normal':nn.tolist(),'tangent':tt.tolist(),'handedness':float(tan[i,3])} for i,nn,tt in zip(q,np.einsum('nij,nj->ni',M,normal[q]),np.einsum('nij,nj->ni',M,tan[q,:3]))]})
 samples.append({'action':action,'phase':phase,'parts':ss})
(out/'native-fit.json').write_text(json.dumps({'rows':rows,'gate':all(not x['nativePairs'] and not x['weldedPairs'] and x['maxStretch']<=1.6 and x['p95']<=1.15 and not x['collapsed'] for x in rows),'scope':'actual native GLB, archived clip transforms, raw native and welded strict pairs, no acceptance'},indent=2));(out/'runtime-samples.json').write_text(json.dumps(samples));print(rows)
