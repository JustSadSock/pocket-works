"""Attempt A: stage graph plus dimension-preserving panel bends, no shape fitting."""
from pose_tailor import *
from time import perf_counter
start=perf_counter();root=Path(sys.argv[6]);draft=json.loads((root/'sew-draft.json').read_text());V=np.array(draft['vertices']);F=np.array(draft['faces']);Q=V.copy();names={j['name']:j['id'] for j in J};panels=draft['panels'];E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],axis=1),axis=0)
# Discrete cylindrical bends preserve each flat triangle edge: column steps
# are exact chords, row steps stay axial. No geometric stretch or body fitting.
for name in ['front','back']:
 p=panels[name];x,y=np.array(p['flat']).T;radius=.20;angle=(x-.225)/.025*2*np.arcsin(.025/(2*radius));Q[p['vertices']]=np.c_[radius*np.sin(angle),.80+y,.035+(1 if name=='front' else -1)*radius*np.cos(angle)]
for side,sign in [('L',1),('R',-1)]:
 h=P[names['upperarm01.'+side]];el=P[names['lowerarm01.'+side]];axis=el-h;axis/=np.linalg.norm(axis);front=np.array([0.,0.,1.]);front-=axis*(front@axis);front/=np.linalg.norm(front);cross=np.cross(front,axis)*sign;cross/=np.linalg.norm(cross);center=h+.045*axis
 for name,s in [('sleeve '+side+' front',1),('sleeve '+side+' back',-1)]:
  p=panels[name];u,v=np.array(p['flat']).T;radius=.070;angle=(v-.0875)/.025*2*np.arcsin(.025/(2*radius));Q[p['vertices']]=center+u[:,None]*axis+radius*np.sin(angle)[:,None]*cross+s*radius*np.cos(angle)[:,None]*front
l=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1);q=np.linalg.norm(Q[E[:,0]]-Q[E[:,1]],axis=1);assert max(abs(l-q))<1e-8
stages=[{'name':'torso','panels':['front','back'],'seams':[s['name'] for s in draft['seams'] if s['name'].startswith(('side ','shoulder '))],'frames':24,'gravity':False},{'name':'sleeve-L','panels':['sleeve L front','sleeve L back'],'seams':['sleeve upper L','sleeve underarm L'],'frames':24,'gravity':False},{'name':'sleeve-R','panels':['sleeve R front','sleeve R back'],'seams':['sleeve upper R','sleeve underarm R'],'frames':24,'gravity':False},{'name':'assembly','panels':list(panels),'seams':[s['name'] for s in draft['seams']],'frames':48,'gravity':True}]
body=poly(B,BF);tree=vtk.vtkOBBTree();tree.SetDataSet(body);tree.BuildLocator();rows=[]
for s in draft['seams']:
 a,b=np.array(s['a']),np.array(s['b']);r={'name':s['name']}
 for key,v in [('old',V),('new',Q)]:
  gaps=np.linalg.norm(v[a]-v[b],axis=1);inter=0
  for x,y in zip(v[a],v[b]):
   pts=vtk.vtkPoints();ids=vtk.vtkIdList();tree.IntersectWithLine(x,y,pts,ids);inter+=bool(pts.GetNumberOfPoints())
  r[key]={'maxGapMm':float(gaps.max()*1000),'crossingSegments':inter}
 rows.append(r)
report={'vertices':Q.tolist(),'stages':stages,'maxInitialEdgeDifferenceMm':float(max(abs(l-q))*1000),'seamPlacement':rows,'method':'isometric discrete cylindrical bends; separate torso and sleeves, then final all-seam drape; retain original rest lengths via Blender rest shape key','seconds':perf_counter()-start,'attempt':'A'};(out/'sequential-plan.json').write_text(json.dumps(report,separators=(',',':'),allow_nan=False));print([(r['name'],r['old'],r['new']) for r in rows]);print('maxInitialEdgeDifferenceMm',report['maxInitialEdgeDifferenceMm'])
