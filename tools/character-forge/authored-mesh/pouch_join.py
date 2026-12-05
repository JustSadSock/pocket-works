"""Author a narrow leather neck with a butt seam matching the actual loop terminal."""
from motion_cut import *
import trimesh
base=json.loads(Path(sys.argv[6]).read_text());parts={p['name']:p for p in base['parts']};p=parts['belt pouch'];loop=parts['pouch belt loop'];v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);lv=np.array(loop['positions']).reshape(-1,3);lf=np.array(loop['indices']).reshape(-1,3);assert len(v)==168 and len(lv)==12
terminal=np.array([4,5,11,10]);c=lv[terminal].mean(0);u=lv[5]-lv[4];u/=np.linalg.norm(u);b=lv[10]-lv[4];b-=u*(u@b);b/=np.linalg.norm(b);b*=np.sign(b@(v[6]-v[:24].mean(0)));n=np.cross(u,b);n*=np.sign(n[1]);assert n[1]>0
a=np.arange(24)*2*np.pi/24;new=v.copy();new[:24]=c+.009*np.cos(a)[:,None]*u+.00115*np.sin(a)[:,None]*b-.00015*n
new[24:48]+=.25*(new[:24].mean(0)-v[:24].mean(0));mesh=trimesh.Trimesh(new,f,process=False);assert mesh.is_watertight and mesh.is_winding_consistent and mesh.volume>0
loc=vtk.vtkStaticCellLocator();loc.SetDataSet(poly(lv,lf));loc.BuildLocator();bindings=[]
for i in range(24):
 cp=[0.,0.,0.];cell=vtk.reference(0);sub=vtk.reference(0);dist=vtk.reference(0.);loc.FindClosestPoint(new[i],cp,cell,sub,dist);ids=lf[int(cell)];tri=lv[ids];uv=np.linalg.lstsq(np.c_[tri[1]-tri[0],tri[2]-tri[0]],np.array(cp)-tri[0],rcond=None)[0];bary=np.maximum(0,np.r_[1-uv.sum(),uv]);bary/=bary.sum();bindings.append({'vertex':i,'face':int(cell),'vertices':ids.tolist(),'bary':bary.tolist(),'restDistance':float(np.linalg.norm(new[i]-bary@tri))})
assert all(set(a['vertices'])<=set(terminal) for a in bindings),bindings
p.update(positions=new.ravel().tolist(),normals=normals(new,f).ravel().tolist());p['authoredSpec']['fixedBindings']=bindings;p['authoredSpec']['construction']+='; flattened leather suspension neck matching loop terminal plane; 0.15mm assembly seam clearance';p['authoredSpec']['jointGeometry']={'terminalVertexIds':terminal.tolist(),'seamClearanceMm':.15,'majorRadiusMm':9,'minorRadiusMm':1.15,'purpose':'separate leather parts meeting end-to-end without overlap; no collision exemption'}
_,pairs=classify(np.r_[new,lv],np.r_[f,lf+len(new)],len(new),len(f));assert len(pairs)==0,pairs
(out/'join-document.json').write_text(json.dumps(base,separators=(',',':'),allow_nan=False));(out/'join-spec.json').write_text(json.dumps({'terminal':terminal.tolist(),'seamGapMm':max(x['restDistance'] for x in bindings)*1000,'capAreaMm2':float(np.pi*.009*.00115*1e6),'rawPairs':pairs,'remainingBindings':len(bindings),'oldRawPairs':8},indent=2));print((out/'join-spec.json').read_text())
