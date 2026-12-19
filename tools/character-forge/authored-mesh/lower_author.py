"""Independent editable section-drafted wool hose and leather turnshoes. No copied garments."""
from motion_cut import *
from scipy.spatial import ConvexHull
from time import perf_counter
import trimesh
mode=int(sys.argv[7]) if len(sys.argv)>7 else 3
assert mode in (1,2,3)
mesh=trimesh.Trimesh(B,BF,process=False)
N=20;angles=np.arange(N)*2*np.pi/N;unit=np.c_[np.cos(angles),np.sin(angles)]
def section(y,side):
 q=trimesh.intersections.mesh_plane(mesh,[0,1,0],[0,y,0]).reshape(-1,3);return q[q[:,0]*side>0][:,[0,2]]
def envelope(ys,k,side):
 y=ys[k];lo=ys[max(0,k-1)];hi=ys[min(len(ys)-1,k+1)];p=B[(B[:,1]>=lo)&(B[:,1]<=hi)&(B[:,0]*side>0)][:,[0,2]];q=[p]
 for yy in [lo,y,hi]:
  if yy>0:q.append(section(yy,side))
 return np.vstack(q)
def ring(q,y,margin):
 if mode==1:
  hull=ConvexHull(q);c=q[hull.vertices].mean(0);eq=hull.equations;den=unit@eq[:,:2].T;rho=np.min(np.where(den>1e-10,-(c@eq[:,:2].T+eq[:,2])/np.maximum(den,1e-10),np.inf),axis=1);p=c+(rho/np.cos(np.pi/N)+margin)[:,None]*unit
 else:
  h=(q@unit.T).max(0)+margin;p=np.array([np.linalg.solve(unit[[i,(i+1)%N]],h[[i,(i+1)%N]]) for i in range(N)])
 return np.c_[p[:,0],np.full(N,y),p[:,1]]
def weights(v,side):
 names={j['name']:j['id'] for j in J};s='L' if side>0 else 'R';ids=[names[k+'.'+s] for k in ['foot','lowerleg02','lowerleg01','upperleg02','upperleg01']];W=np.zeros((len(v),5))
 if mode!=3:
  ys=np.array([.075,.23,.47,.71,.86])
  for i,y in enumerate(v[:,1]):
   if y<=ys[0]:W[i,0]=1
   elif y>=ys[-1]:W[i,-1]=1
   else:
    k=np.searchsorted(ys,y)-1;t=(y-ys[k])/(ys[k+1]-ys[k]);t=t*t*(3-2*t);W[i,k]=1-t;W[i,k+1]=t
 else:
  for y in np.unique(v[:,1]):
   mask=(abs(B[:,1]-y)<.035)&(B[:,0]*side>0);a=np.bincount(bj[mask].ravel(),weights=bw[mask].ravel(),minlength=len(J))[ids]
   if y<=.045:a=np.array([1.,0,0,0,0])
   if a.sum()==0:raise ValueError('Missing anatomical section weights')
   W[v[:,1]==y]=a/a.sum()
 j=np.tile(ids+[0]*3,(len(v),1));w=np.c_[W,np.zeros((len(v),3))];order=np.argsort(-w,axis=1,kind='stable');return np.take_along_axis(j,order,1),np.take_along_axis(w,order,1)
def faces_for(rings):
 f=[]
 for k in range(rings-1):
  for i in range(N):
   a=k*N+i;b=k*N+(i+1)%N;c=a+N;d=b+N;f.extend([[a,c,d],[a,d,b]])
 return np.array(f,dtype=np.int64)
def hose(side):
 ys=[.132,.138,.17,.22,.29,.36,.43,.47,.50,.53,.57,.64,.71,.77,.81,.83]
 v=np.vstack([ring(section(y,side),y,.0055+.0025*np.sin(19*y)**2 if y<.79 else .0045) if mode==1 else ring(envelope(ys,k,side),y,.004 if y<.79 else .0025) for k,y in enumerate(ys)])
 f=faces_for(len(ys));jj,ww=weights(v,side);v,f,jj,ww,n=lined(v,f,jj,ww,.0015);s='L' if side>0 else 'R';p=make_part('trousers '+s,v,f,jj,ww,n,[.32,.30,.235],{'kind':'cloth','roughness':.96,'metallic':0},{'method':'independent wool hose, editable section draft','sections':ys,'liningMetres':.0015});p['layer']=1
 shade=np.tile(.92+.06*np.cos(angles*2+.5),len(ys));shade*=.97+.03*np.sin(v[:n,1]*145);p['vertexTint']=np.repeat(np.r_[shade,shade][:,None],3,axis=1).ravel().tolist();return p
def shoe(side):
 ys=[-.006,-.001,.008,.018,.03,.045,.06,.08,.10,.118,.128,.131];rings=[];footprint=B[(B[:,1]<.038)&(B[:,0]*side>0)][:,[0,2]]
 for k,y in enumerate(ys):
  rings.append(ring(footprint if y<=.008 else (section(y,side) if mode==1 else envelope(ys,k,side)),y,(.009 if y<.02 else .0075 if y<.10 else .005) if mode==1 else (.005 if y<.10 else .004)))
 v=np.vstack(rings);f=faces_for(len(rings));jj,ww=weights(v,side);n=len(v);inner=v.copy();c=np.asarray(rings)[:,:,[0,2]].mean(1);d=v[:,[0,2]]-np.repeat(c,N,0);d/=np.maximum(np.linalg.norm(d,axis=1)[:,None],1e-9);inner[:,[0,2]]-=.002*d;inner[:N,1]+=.002;inner[N:2*N,1]+=.0005
 vertices=np.r_[v,inner,v[:N].mean(0)[None],inner[:N].mean(0)[None]];faces=[*f,*(f[:,::-1]+n)]
 for i in range(N):
  k=(i+1)%N;faces.extend([[2*n,i,k],[2*n+1,k+n,i+n]]);a=n-N+i;b=n-N+k;faces.extend([[b,a,a+n],[b,a+n,b+n]])
 f=np.array(faces,dtype=np.int64);jj=np.r_[jj,jj,jj[:1],jj[:1]];ww=np.r_[ww,ww,ww[:1],ww[:1]];p=make_part('boot '+('L' if side>0 else 'R'),vertices,f,jj,ww,n,[.205,.116,.062],{'kind':'leather','roughness':.87,'metallic':0},{'method':'turnshoe section draft; integrated sole and collar; no separate welt','sections':ys,'soleThicknessMetres':.002});p.pop('outerVertexCount');p['layer']=2
 t=np.ones((len(vertices),3));t[vertices[:,1]<.009]=[.48,.46,.40];t[vertices[:,1]>.119]=[.72,.72,.67];t*=(.92+.06*np.sin(vertices[:,0]*95+vertices[:,2]*51)**2)[:,None];p['vertexTint']=t.ravel().tolist();return p
if __name__=='__main__':
 start=perf_counter();base=json.loads(Path(sys.argv[6]).read_text());new=[hose(1),hose(-1),shoe(1),shoe(-1)];build=perf_counter()-start;names={p['name'] for p in new};base['parts']=[p for p in base['parts'] if p['name'] not in names and not p['name'].startswith('boot welt')]+new;(out/'lower-document.json').write_text(json.dumps(base,separators=(',',':'),allow_nan=False));reports={};start=perf_counter()
 for p in new:
  mm=trimesh.Trimesh(np.array(p['positions']).reshape(-1,3),np.array(p['indices']).reshape(-1,3),process=False);assert mm.is_watertight and mm.is_winding_consistent and mm.volume>0
  print(p['name'],len(p['indices'])//3,flush=True);reports[p['name']]=audit(p,[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)])
 (out/'lower-control.json').write_text(json.dumps(reports,indent=2));(out/'lower-timing.json').write_text(json.dumps({'geometrySeconds':build,'controlAuditSeconds':perf_counter()-start,'attempt':mode,'manualMeshEdits':0,'triangles':sum(len(p['indices'])//3 for p in base['parts'])},indent=2))
