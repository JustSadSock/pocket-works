"""Actual rigid transform relative to coherent support patch, not one deformed triangle."""
from lower_depth import *
from rigid_surface import rigid_fit
new=decode(sys.argv[6]);parts,nodes,ch,g=new;groups=g['extras']['rigidSurfaceStudy']['groups'];rows=[]
phases=[('rest',0)]+[('idle',i/8) for i in range(9)]+[('walk',i/48) for i in range(49)]+[('walk',(6*i+.5)/48) for i in range(8)]+[('walk',.26),('walk',.29),('walk',.77)]
for group in groups:
 host=group['host'];ids=group['supportVertexIds'];a=parts[host][0][ids];radius=float(max(np.linalg.norm(parts[n][0]-a.mean(0),axis=1).max() for n in group['parts']));rr=[]
 for action,phase in phases:
  b=posed(new,host,action,phase)[ids];ref,t,e=rigid_fit(a,b);node=group['node'];rot=np.eye(3);tr=np.zeros(3)
  if action!='rest':ts,sl,tv=ch[(action,node)];x=float(ts[-1])*phase;rot=sl([x])[0].as_matrix();tr=np.array([np.interp(x,ts,tv[:,k]) for k in range(3)])
  angle=float(R.from_matrix(rot@ref.T).magnitude());pivot=float(np.linalg.norm(rot@a.mean(0)+tr-(ref@a.mean(0)+t)));bound=pivot+2*radius*np.sin(angle/2);patch=float(e.max());rr.append({'action':action,'phase':phase,'rotationResidualDegrees':float(np.rad2deg(angle)),'supportCentroidResidualMm':pivot*1000,'patchDeformationResidualMm':patch*1000,'maxRigidDisplacementBoundMm':float(bound*1000)})
 rows.append({'group':group['group'],'maxRadiusMm':radius*1000,'angleOnlyLimitDegreesAt6mm':float(np.rad2deg(2*np.arcsin(min(1,.006/(2*radius))))),'maxima':{k:max(x[k] for x in rr) for k in rr[0] if k not in ['action','phase']},'proposedCriterion':'combined pivot and angular displacement bound <=6 mm; patch deformation residual is separate, no change to existing collision or absolute attachment gate','rows':rr})
(out/'rigid-patch-orientation.json').write_text(json.dumps(rows,indent=2));print([(a['group'],a['maxRadiusMm'],a['angleOnlyLimitDegreesAt6mm'],a['maxima']) for a in rows])
