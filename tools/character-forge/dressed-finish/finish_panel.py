"""Second bounded artwork: integrated sewn-looking apron/pocket rims, no cloth solver."""
import json,sys,hashlib,time
from pathlib import Path
import numpy as np
from surface_ops import normals
from patch_ops import extrude_patch
def author(src,out):
 start=time.perf_counter();out.mkdir(parents=True,exist_ok=True);m=json.loads((src/'model.json').read_text());p=m['parts'][0];v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);j=np.array(p['joints']).reshape(-1,4);w=np.array(p['weights']).reshape(-1,4);c=np.array(p['vertexTint']).reshape(-1,3);labels=np.array(json.loads((src/'face-regions.json').read_text()));stats={}
 def patch(kind,mask,dz,side,cap=None):
  nonlocal v,f,j,w,c,labels
  v,f,j,w,c,labels,stats[kind]=extrude_patch(v,f,j,w,c,labels,mask,np.array([0.,0.,dz]),side,cap)
 xyz=v[f].mean(1);x,y,z=xyz.T;N=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);N/=np.linalg.norm(N,axis=1)[:,None];width=.113+.063*np.clip((1.04-y)/.10,0,1)
 mask=(labels=='trunk')&(abs(x)<width)&(y>.798)&(y<1.251)&(z>.105)&(N[:,2]>.40)
 patch('apron panel',mask,.007,[.15,.062,.021])
 xyz=v[f].mean(1);x,y,z=xyz.T;N=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);N/=np.linalg.norm(N,axis=1)[:,None]
 mask=(labels=='trunk')&(x>-.105)&(x<-.025)&(y>1.010)&(y<1.113)&(z>.145)&(N[:,2]>.45)
 patch('pocket patch',mask,.007,[.10,.041,.014],[.25,.115,.043])
 xyz=v.copy();x,y,z=xyz.T;sel=(x>-.108)&(x<-.023)&(y>1.095)&(y<1.12)&(z>.17);c[sel]=np.array([.42,.226,.087]);p.update(positions=v.ravel().tolist(),indices=f.ravel().tolist(),joints=j.ravel().tolist(),weights=w.ravel().tolist(),normals=normals(v,f).ravel().tolist(),vertexTint=c.ravel().tolist());m['statistics']['triangleCount']=sum(len(x['indices'])//3 for x in m['parts']);m['statistics']['vertices']=sum(len(x['positions'])//3 for x in m['parts']);m['spec']['recipe']='research-leatherworker-finish-ii';m['spec']['provenance'].append({'author':'Pocket Works','license':'original authoring','origin':'second bounded art derivative, selected surface patches with explicit connected rim, exact duplicated seam weights'});(out/'model.json').write_text(json.dumps(m,separators=(',',':'),allow_nan=False));(out/'face-regions.json').write_text(json.dumps(labels.tolist(),separators=(',',':')));(out/'art-receipt.json').write_text(json.dumps({'sourceModelSha256':hashlib.sha256((src/'model.json').read_bytes()).hexdigest(),'patches':stats,'seconds':time.perf_counter()-start,'scope':'original shared surface topology with local explicit cap and rim; no separate fitted garment, no claim of safe deformation before audit'},indent=2));print(stats,m['statistics']['triangleCount'])
if __name__=='__main__':author(Path(sys.argv[1]),Path(sys.argv[2]))
