"""New exact anatomical correspondence short-sleeve cut, motion reference least squares. Research only."""
from pose_tailor import *
def normals(v,f):
 a=v[f];q=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]);z=np.zeros_like(v)
 for k in range(3):np.add.at(z,f[:,k],q)
 return z/np.maximum(np.linalg.norm(z,axis=1)[:,None],1e-15)
def boundaries(f):
 es=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1);e,c=np.unique(es,axis=0,return_counts=True);assert c.max()<=2;bd=set(map(tuple,e[c==1]));return [(x,y) for a,b,c in f for x,y in [(a,b),(b,c),(c,a)] if tuple(sorted((x,y))) in bd]
def lined(v,f,jj,ww,thick=.0025):
 n=len(v);inner=v-thick*normals(v,f);rim=[]
 for a,b in boundaries(f):rim.extend([[b,a,a+n],[b,a+n,b+n]])
 return np.r_[v,inner],np.r_[f,f[:,::-1]+n,np.array(rim,dtype=np.int64).reshape(-1,3)],np.r_[jj,jj],np.r_[ww,ww],n
def make_part(name,v,f,jj,ww,n,color,material,extra):
 w4=ww[:,:4]/ww[:,:4].sum(1)[:,None];return {'name':name,'positions':v.ravel().tolist(),'normals':normals(v,f).ravel().tolist(),'indices':f.ravel().tolist(),'joints':jj[:,:4].ravel().tolist(),'weights':w4.ravel().tolist(),'joints8':jj.ravel().tolist(),'weights8':ww.ravel().tolist(),'color':color,'component':'clothing','layer':1,'material':material,'outerVertexCount':n,'binding':0,'authoredSpec':extra}
def generate():
 mask=(B[:,1]>=.96)&(B[:,1]<=1.49)&(abs(B[:,0])<.30);faces=BF[mask[BF].all(1)];ids=np.unique(faces);mapping=np.full(len(B),-1);mapping[ids]=np.arange(len(ids));f=mapping[faces];v=B[ids].copy();jj=bj[ids].copy();ww=bw[ids].copy()
 Msum=np.zeros((len(v),3,3));rhs=np.zeros_like(v);ref=[('rest',0),('idle',0)]+[('walk',k/8) for k in range(8)]
 for action,phase in ref:
  r,t,_,_=transforms(action,phase);b=skin(B,bj,bw,r,t);dn=normals(b,BF)[ids];m=(r[jj]*ww[:,:,None,None]).sum(1);Msum+=np.einsum('nki,nkj->nij',m,m);rhs+=np.einsum('nki,nk->ni',m,dn)
 direction=np.linalg.solve(Msum,rhs[...,None]).squeeze(-1);direction/=np.maximum(np.linalg.norm(direction,axis=1)[:,None],1e-9)
 x,y,z=v.T;room=.014+.014*np.exp(-((np.abs(x)-.18)/.09)**2-((y-1.33)/.13)**2);room+=.006*np.sin(11*y+5*z)**2;v+=room[:,None]*direction
 hem_edges=[(a,b) for a,b in boundaries(f) if max(B[ids[a],1],B[ids[b],1])<1.02];link={a:b for a,b in hem_edges};assert len(link)==len(hem_edges)>12 and set(link)==set(link.values());start=min(link);ring=[start];k=link[start]
 while k!=start:ring.append(k);k=link[k]
 assert len(ring)==len(link);ring=np.array(ring);origin=np.array([0.,.98,.018]);rr=v[ring]-origin;prev=ring
 for u in [.45,1.]:
  q=v[ring].copy();q[:,1]=q[:,1]*(1-u)+(.82+.013*np.cos(np.arctan2(rr[:,0],rr[:,2])*3))*u;q[:,[0,2]]=origin[[0,2]]+rr[:,[0,2]]*(1+.28*u)+.009*u*np.c_[np.sin(np.arange(len(ring))*.7),np.cos(np.arange(len(ring))*.7)];new=np.arange(len(v),len(v)+len(q));v=np.r_[v,q];jj=np.r_[jj,jj[ring]];ww=np.r_[ww,ww[ring]];added=[]
  for i in range(len(ring)):
   k=(i+1)%len(ring);added.extend([[prev[k],prev[i],new[i]],[prev[k],new[i],new[k]]])
  f=np.r_[f,np.array(added)];prev=new
 v,f,jj,ww,n=lined(v,f,jj,ww);return make_part('motion reference short sleeve tunic',v,f,jj,ww,n,[.37,.32,.21],{'kind':'cloth','roughness':.95,'metallic':0},{'construction':'exact source correspondence, pose-normal least squares, short sleeves, attached lower skirt','sourceVertexIds':ids.tolist(),'referencePhases':ref,'liningMetres':.0025})
def audit(p,phases):
 v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);js=np.array(p['joints8']).reshape(-1,8);ws=np.array(p['weights8']).reshape(-1,8);e=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1),axis=0);rest=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);rows=[]
 for action,phase in phases:
  r,t,_,_=transforms(action,phase);d=skin(v,js,ws,r,t);bb=skin(B,bj,bw,r,t);_,pairs=classify(np.r_[d,bb],np.r_[f,BF+len(d)],len(d),len(f));sp=[(a,b) for a,b in pairs if b<len(f)];cp=[(a,b-len(f)) for a,b in pairs if b>=len(f)];ratio=np.linalg.norm(d[e[:,0]]-d[e[:,1]],axis=1)[rest>1e-6]/rest[rest>1e-6];row={'action':action,'phase':phase,'self':len(sp),'body':len(cp),'max':float(ratio.max()),'p95':float(np.sort(ratio)[int((len(ratio)-1)*.95)]),'collapsed':int((ratio<.1).sum()),'shortEdges':int((rest<=1e-6).sum()),'selfTrianglePairs':sp,'bodyTrianglePairs':cp};rows.append(row);print({k:v for k,v in row.items() if not k.endswith('Pairs')},flush=True)
 return rows
if __name__=='__main__':
 p=generate();(out/'motion-cut-document.json').write_text(json.dumps({'version':1,'rig':[{k:j[k] for k in ['id','name','parent','position','local']} for j in J],'parts':[p]},separators=(',',':'),allow_nan=False));print('tris',len(p['indices'])//3,flush=True);rows=audit(p,[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]);(out/'motion-cut-control.json').write_text(json.dumps(rows,indent=2))
