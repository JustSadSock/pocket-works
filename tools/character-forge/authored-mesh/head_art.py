"""Original combed hair relief and rounded beard silhouette, separate from Character Core."""
from motion_cut import *
import trimesh
from collections import Counter
from copy import deepcopy
base=json.loads(Path(sys.argv[6]).read_text());parts={p['name']:p for p in base['parts']}
def project(xy):
 tri=B[BF];tri=tri[(tri[:,:,1].max(1)>1.51)&(tri[:,:,1].min(1)<1.62)&(tri[:,:,2].max(1)>.07)];a=tri[:,0,:2];u=tri[:,1,:2]-a;v=tri[:,2,:2]-a;det=u[:,0]*v[:,1]-u[:,1]*v[:,0];good=abs(det)>1e-12;out=[]
 for x in xy:
  d=x-a;alpha=np.divide(d[:,0]*v[:,1]-d[:,1]*v[:,0],det,out=np.zeros(len(det)),where=good);beta=np.divide(u[:,0]*d[:,1]-u[:,1]*d[:,0],det,out=np.zeros(len(det)),where=good);ok=good&(alpha>=-1e-8)&(beta>=-1e-8)&(alpha+beta<=1+1e-8);assert ok.any();z=tri[:,0,2]+alpha*(tri[:,1,2]-tri[:,0,2])+beta*(tri[:,2,2]-tri[:,0,2]);out.append(z[ok].max())
 return np.array(out)
def beard(first=False):
 p=deepcopy(parts['beard']);n=p['outerVertexCount'];rows,cols=19,35;assert n==rows*cols;uv=np.array([(2*j/(cols-1)-1,i/(rows-1)) for i in range(rows) for j in range(cols)]);u,a=uv.T;e=abs(u);x=.047*u
 if first:x=.05*u*(.86+.14*np.sin(np.pi*a)**.65)+.0011*np.sin(10*a+5*u)*(1-e**2)*np.sin(np.pi*a)
 lower=1.532+.025*e**2.2;upper=1.560+.035*e**2.2;wave=.0015*np.sin(7*np.pi*u+1.5*a)*(1-.4*e)*np.sin(np.pi*a/2);y=lower+(upper-lower)*a+wave;xy=np.c_[x,y];z=project(xy);fade=(np.sin(np.pi*a)**.7)*np.cos(np.pi*u/2)**.5;locks=.0014*(.5+.5*np.cos(7*np.pi*u+2.2*a+1.4*np.sin(4*a)))**2;volume=.0041+fade*(.0037+locks);outer=np.c_[xy,z+volume];inner=outer.copy();inner[:,2]-=.0013+.0003*fade;v=np.r_[outer,inner];f=np.array(p['indices']).reshape(-1,3);m=trimesh.Trimesh(v,f,process=False);assert m.is_watertight and m.is_winding_consistent and m.volume>0
 color=(.86+.08*np.cos(7*np.pi*u+2.2*a+1.4*np.sin(4*a))+.04*np.cos(19*np.pi*u-5*a));tint=np.clip(color[:,None]*[1.08,.95,.83],0,1);p.update(positions=v.ravel().tolist(),normals=normals(v,f).ravel().tolist(),vertexTint=np.r_[tint,tint].ravel().tolist(),color=[.20,.125,.076]);p['authoredSpec']['construction']='rounded side silhouette; directional combed geometric locks, tapered paired thickness; projected full anatomy';return p
def scalp():
 p=deepcopy(parts['scalp cropped']);v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);j=np.array(p['joints8']).reshape(-1,8);w=np.array(p['weights8']).reshape(-1,8);dense=np.zeros((len(v),len(J)));np.add.at(dense,(np.arange(len(v))[:,None],j),w);edge_count=Counter(tuple(sorted((int(a),int(b)))) for tri in f for a,b in zip(tri,np.roll(tri,-1)));boundary={i for e,count in edge_count.items() if count==1 for i in e};vs=list(v);ds=list(dense);edge_ids={};bd=set(boundary)
 for a,b in sorted(edge_count):
  edge_ids[a,b]=len(vs);vs.append((v[a]+v[b])/2);ds.append((dense[a]+dense[b])/2)
  if edge_count[a,b]==1:bd.add(edge_ids[a,b])
 ff=[]
 for a,b,c in f:
  ab=edge_ids[tuple(sorted((a,b)))];bc=edge_ids[tuple(sorted((b,c)))];ca=edge_ids[tuple(sorted((c,a)))];ff.extend([[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]])
 vv=np.array(vs);ff=np.array(ff);ds=np.array(ds);center=np.array([0,1.64,.052]);rad=vv-center;rad/=np.maximum(np.linalg.norm(rad,axis=1)[:,None],1e-10);theta=np.arctan2(rad[:,0],rad[:,2]);alpha=np.arccos(np.clip(rad[:,1],-1,1));from scipy.spatial import cKDTree
 distance=cKDTree(vv[sorted(bd)]).query(vv)[0];fade=np.clip(distance/.026,0,1);phase=10*theta+5*alpha+1.4*np.sin(2*theta);height=(.0012+.0043*(.5+.5*np.cos(phase))**3)*fade;vv+=rad*height[:,None];jj=np.argsort(-ds,axis=1,kind='stable')[:,:8];ww=np.take_along_axis(ds,jj,1);ww/=ww.sum(1)[:,None];w4=ww[:,:4]/ww[:,:4].sum(1)[:,None];color=.80+.14*(.5+.5*np.cos(phase))+.035*np.sin(29*alpha);tint=np.clip(color[:,None]*[1.06,.96,.84],0,1);p.update(positions=vv.ravel().tolist(),indices=ff.ravel().tolist(),normals=normals(vv,ff).ravel().tolist(),joints=jj[:,:4].ravel().tolist(),weights=w4.ravel().tolist(),joints8=jj.ravel().tolist(),weights8=ww.ravel().tolist(),vertexTint=tint.ravel().tolist(),color=[.18,.107,.061]);return p
if __name__=='__main__':
 phases=[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]
 negative=beard(True);(out/'beard-art-first-negative.json').write_text(json.dumps(audit(negative,phases),indent=2));(out/'beard-art-first-candidate.json').write_text(json.dumps(negative,separators=(',',':'),allow_nan=False))
 for p in [beard(),scalp()]:
  (out/(p['name'].replace(' ','-')+'-art-candidate.json')).write_text(json.dumps(p,separators=(',',':'),allow_nan=False));rows=audit(p,phases);(out/(p['name'].replace(' ','-')+'-art-control.json')).write_text(json.dumps(rows,indent=2));print(p['name'],len(p['indices'])//3,flush=True)
  if any(x['self'] or x['body'] or x['max']>1.6 or x['p95']>1.15 or x['collapsed'] for x in rows):print('REJECT',p['name']);continue
  parts[p['name']]=p
 base['parts']=list(parts.values());(out/'art-document.json').write_text(json.dumps(base,separators=(',',':'),allow_nan=False));print('parts',sum(len(p['indices'])//3 for p in base['parts']))
