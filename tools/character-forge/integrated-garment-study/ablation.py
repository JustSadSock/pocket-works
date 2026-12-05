"""Fixed eight-case diagnosis, no candidate selection or pose mutation."""
import json,sys,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
src,prev,out=map(Path,sys.argv[1:4]);out.mkdir(exist_ok=True,parents=True)
m=json.loads((src/'makehuman-base.json').read_text());p=m['parts'][0];v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);j=m['joints'];by={a['name']:a['id'] for a in j};pos=np.array([a['position'] for a in j]);js=np.array(p['joints8']).reshape(-1,8);ws=np.array(p['weights8']).reshape(-1,8);e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);ok=L>1e-6;e=e[ok];L=L[ok]
control=json.loads((prev/'pose-input.json').read_text());new=R.from_quat(control['rotations']).as_matrix();wnew=np.array(control['weights8']).reshape(-1,8);assert np.array_equal(js,np.array(control['joints8']).reshape(-1,8));old=np.tile(np.eye(3),(len(j),1,1))
for side,s in [('L',1),('R',-1)]:
 old[by['upperarm01.'+side]]=R.from_euler('z',-s*25,degrees=True).as_matrix();old[by['lowerarm01.'+side]]=R.from_euler('x',25,degrees=True).as_matrix()
def deform(q,w):
 rr=[];pp=[]
 for a in j:
  i=a['id'];par=a['parent'];l=np.array(a['local']);rr.append(q[i] if par<0 else rr[par]@q[i]);pp.append(l if par<0 else pp[par]+rr[par]@l)
 rr=np.array(rr);t=np.array(pp)-np.einsum('nij,nj->ni',rr,pos);return np.sum((np.einsum('nkij,nj->nki',rr[js],v)+t[js])*w[:,:,None],axis=1)
rows=[]
for other in ['old','new']:
 for axis in ['old','new']:
  for weights in ['old','new']:
   q=(old if other=='old' else new).copy()
   for side in ['L','R']:q[by['lowerarm01.'+side]]=(old if axis=='old' else new)[by['lowerarm01.'+side]]
   z=deform(q,ws if weights=='old' else wnew);r=np.linalg.norm(z[e[:,0]]-z[e[:,1]],axis=1)/L;rows.append(dict(rotations=other,elbowAxis=axis,weights=weights,maxStretch=float(r.max()),P95=float(np.percentile(r,95)),over=int((r>1.6).sum()),collapse=int((r<.1).sum()),worstEdges=[{'ids':e[k].tolist(),'stretch':float(r[k])} for k in np.argsort(r)[-6:][::-1]]))
print([(r['rotations'],r['elbowAxis'],r['weights'],round(r['maxStretch'],6),r['over']) for r in rows]);(out/'ablation.json').write_text(json.dumps({'rows':rows,'scope':'fixed factorial diagnosis, no new pose adopted, no collision qualification'},indent=2))
