"""One bounded sole re-draft to align inherited ground, not a Cyclic49 edit."""
from motion_cut import *
from time import perf_counter
import trimesh
base=json.loads(Path(sys.argv[6]).read_text());model=json.loads(Path(sys.argv[7]).read_text());ground=model['spec']['groundY'];reports={};control=[];start=perf_counter()
for p in base['parts']:
 if p['name'] not in ['boot L','boot R']:continue
 v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);j=np.array(p['joints8']).reshape(-1,8);w=np.array(p['weights8']).reshape(-1,8);new=v.copy();u=np.clip((v[:,1]-.008)/.037,0,1);blend=1-u*u*(3-2*u);new[:,1]+=.011*blend
 q={**p,'positions':new.ravel().tolist(),'normals':normals(new,f).ravel().tolist()};m=trimesh.Trimesh(new,f,process=False);assert m.is_watertight and m.is_winding_consistent and m.volume>0
 a=audit(q,[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]);reports[p['name']]=a
 for action,phase in [('idle',i/8) for i in range(9)]+[('walk',i/48) for i in range(49)]:
  r,t,_,_=transforms(action,phase);o=skin(v,j,w,r,t);b=skin(new,j,w,r,t);control.append({'name':p['name'],'action':action,'phase':phase,'oldGroundDeltaMm':float((o[:,1].min()-ground)*1000),'newGroundDeltaMm':float((b[:,1].min()-ground)*1000)})
 p.update(q);p['authoredSpec']['soleRevision']='11 mm outsole/inner sole geometric alignment, blended to zero at 45 mm; no motion edits'
(out/'sole-candidate-document.json').write_text(json.dumps(base,separators=(',',':'),allow_nan=False));(out/'sole-control.json').write_text(json.dumps({'method':'actual source motion, fixed existing ground plane; sole min only, no heel/toe anchor drift or qualification claim','groundY':ground,'rows':control,'controlAudit':reports,'seconds':perf_counter()-start},indent=2));print('ground minima',[(n,min(r['oldGroundDeltaMm'] for r in control if r['name']==n and r['action']=='walk'),min(r['newGroundDeltaMm'] for r in control if r['name']==n and r['action']=='walk')) for n in reports])
