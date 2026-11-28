"""Conditional transfer of physically sewn form. Never force-close large seams."""
from motion_cut import *
from time import perf_counter
import trimesh
start=perf_counter();d=json.loads((out/'sew-draft.json').read_text());q=json.loads((out/'sewn-raw.json').read_text());r=json.loads((out/'sew-report.json').read_text());v=np.array(q['positions']);f=np.array(q['faces']);assert f.tolist()==d['faces']
if not r['drapeGate']:
 (out/'sew-import-rejected.json').write_text(json.dumps({'reason':'actual Blender seam/strain/area control rejected; no artificial weld, import or admission','drapeGate':False}));print('Sewn form rejected before forced welding');sys.exit(0)
parent=list(range(len(v)))
def find(i):
 while parent[i]!=i:i=parent[i]
 return i
for a,b in d['sewingEdges']:
 assert np.linalg.norm(v[a]-v[b])<=.003;parent[find(b)]=find(a)
groups={}
for i in range(len(v)):groups.setdefault(find(i),[]).append(i)
new=[];ids=np.zeros(len(v),int)
for ix,group in enumerate(groups.values()):
 center=v[group].mean(0);assert np.max(np.linalg.norm(v[group]-center,axis=1))<=.003;new.append(center);ids[group]=ix
v=np.array(new);f=ids[f];assert all(len(set(x))==3 for x in f)
m=trimesh.Trimesh(v,f,process=False);m.fix_normals();f=m.faces;assert m.is_winding_consistent and max(np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0,return_counts=True)[1])==2
# Choose exterior normal by nearest original body normal consensus.
bn=normals(B,BF);from scipy.spatial import cKDTree
near=cKDTree(B).query(v)[1];vn=normals(v,f)
if np.median(np.sum(vn*bn[near],axis=1))<0:f=f[:,::-1]
# Transfer from original full anatomy using existing triangle barycentric correspondence;
# no pose-specific optimization or adjustment of authored cloth dimensions.
loc=vtk.vtkStaticCellLocator();loc.SetDataSet(poly(B,BF));loc.BuildLocator();jj=[];ww=[]
for x in v:
 c=[0.,0.,0.];cell=vtk.reference(0);sub=vtk.reference(0);dist=vtk.reference(0.);loc.FindClosestPoint(x,c,cell,sub,dist);i=BF[int(cell)];tri=B[i];uv=np.linalg.lstsq(np.c_[tri[1]-tri[0],tri[2]-tri[0]],np.array(c)-tri[0],rcond=None)[0];bary=np.maximum(0,np.r_[1-uv.sum(),uv]);bary/=bary.sum();dense=np.zeros(len(J))
 for k,a in enumerate(i):np.add.at(dense,bj[a],bw[a]*bary[k])
 j=np.argsort(-dense,kind='stable')[:8];w=dense[j];jj.append(j);ww.append(w/w.sum())
v,f,jj,ww,n=lined(v,f,np.array(jj),np.array(ww),.0025);m=trimesh.Trimesh(v,f,process=False);m.fix_normals();assert m.is_watertight and m.is_winding_consistent and m.volume>0
p=make_part('authored artisan tunic',v,m.faces,jj,ww,n,[.31,.32,.19],{'kind':'cloth','roughness':.96,'metallic':0},{'construction':'actual Blender offline sewn original 8-panel form; sub-3mm seam weld; paired 2.5mm lining; source triangle barycentric transfer','productionAdmission':False});p['layer']=1
(out/'sewn-document.json').write_text(json.dumps({'version':1,'rig':[{k:j[k] for k in ['id','name','parent','position','local']} for j in J],'parts':[p]},separators=(',',':'),allow_nan=False))
rows=audit(p,[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]);(out/'sewn-control.json').write_text(json.dumps(rows,indent=2));(out/'sewn-import-timing.json').write_text(json.dumps({'seconds':perf_counter()-start,'scope':'weld, skin, lined topology and seven-state control; excludes design and environment'}))
