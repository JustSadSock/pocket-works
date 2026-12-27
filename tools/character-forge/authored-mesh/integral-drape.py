"""Attempt B: offline physical drape of exact seam-connected cut, not simulated loose sewing.
The original panel flat lengths equal the assembled mesh lengths. Stock Blender Cloth.
"""
import bpy,json,sys,time,hashlib
import numpy as np
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:];out=Path(args[0]).resolve();source=json.loads(Path(args[1]).read_text());spec=json.loads((out/'sew-draft.json').read_text())
V=np.array(spec['vertices']);F=np.array(spec['faces']);Q=np.array(spec['assembledVertices']);G=np.array(spec['assembledFaces']);mapping=np.array(spec['panelToAssembled']);pairs=np.array(spec['sewingEdges']);E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],axis=1),axis=0);L=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1);assert np.max(abs(Q[mapping]-V))<1e-9 and L.min()>0 and np.all(mapping[pairs[:,0]]==mapping[pairs[:,1]])
start=time.perf_counter();bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.render.fps=24;scene.frame_start=1;scene.frame_end=96
def mesh(name,v,f):
 m=bpy.data.meshes.new(name);m.from_pydata([(float(x),float(-z),float(y)) for x,y,z in v],[],f);m.update();ob=bpy.data.objects.new(name,m);scene.collection.objects.link(ob);return ob
b=source['parts'][0];body=mesh('Full CC0 source anatomy collision',np.array(b['positions']).reshape(-1,3),np.array(b['indices']).reshape(-1,3).tolist());body.modifiers.new('Anatomy collision','COLLISION');body.collision.thickness_outer=.002
cloth=mesh('Preassembled integral sleeve tunic',Q,G.tolist())
assert len(cloth.data.vertices)==len(Q) and len(cloth.data.polygons)==len(G)
for name,p in spec['panels'].items():cloth.vertex_groups.new(name=name).add(np.unique(mapping[p['vertices']]).tolist(),1.,'REPLACE')
# Preserve exact author panel geometry in separate editable collection, not participating in simulation.
cut=bpy.data.collections.new('Original flat panels');scene.collection.children.link(cut);cut.hide_render=True;cut.hide_viewport=True
for k,(name,p) in enumerate(spec['panels'].items()):
 v=np.array(p['flat']);ob=mesh(name,np.c_[v,np.zeros(len(v))],p['faces']);scene.collection.objects.unlink(ob);cut.objects.link(ob);ob.location.x=1.5+(k%2)*1.2;ob.location.y=(k//2)*1.2
mat=bpy.data.materials.new('Original wool');mat.diffuse_color=(.30,.28,.19,1);cloth.data.materials.append(mat)
mod=cloth.modifiers.new('Offline drape of exact seam assembly','CLOTH');s=mod.settings;s.quality=8;s.mass=.3;s.tension_stiffness=35;s.compression_stiffness=35;s.shear_stiffness=20;s.bending_stiffness=.4;s.use_sewing_springs=False
col=mod.collision_settings;col.use_collision=True;col.distance_min=.003;col.use_self_collision=True;col.self_distance_min=.003;col.collision_quality=4;mod.point_cache.frame_start=1;mod.point_cache.frame_end=96
for frame,gravity in [(1,0),(24,-9.81),(96,-9.81)]:scene.gravity=(0,0,gravity);scene.keyframe_insert(data_path='gravity',frame=frame)
scene.frame_set(1);bpy.context.view_layer.objects.active=cloth;cloth.select_set(True);cloth['scope']='exact preassembly, offline drape only; no Dynamic Cloth qualification';bpy.ops.wm.save_as_mainfile(filepath=str(out/'integral-source.blend'))
def areas(v,f):q=v[f];return np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)/2
def measure(q):
 expanded=q[mapping];ratio=np.linalg.norm(expanded[E[:,0]]-expanded[E[:,1]],axis=1)/L;pa={};seams={}
 for name,p in spec['panels'].items():
  f=np.array(p['vertices'])[np.array(p['faces'])];pa[name]=float(areas(expanded,f).sum()/areas(V,f).sum())
 for z in spec['seams']:
  a,b=np.array(z['a']),np.array(z['b']);seams[z['name']]={'originalLengthM':z['lengthM'],'sideALengthM':float(np.linalg.norm(np.diff(expanded[a],axis=0),axis=1).sum()),'sideBLengthM':float(np.linalg.norm(np.diff(expanded[b],axis=0),axis=1).sum()),'maxGapMm':float(np.linalg.norm(expanded[a]-expanded[b],axis=1).max()*1000)}
 return {'maxEdgeRatio':float(ratio.max()),'p95EdgeRatio':float(np.percentile(ratio,95)),'minEdgeRatio':float(ratio.min()),'collapsedEdges':int((ratio<.1).sum()),'maxSeamGapMm':max(x['maxGapMm'] for x in seams.values()),'panelAreaRatios':pa,'seams':seams}
rows=[];q=Q.copy();errors=[]
try:
 for frame in range(1,97):
  scene.frame_set(frame);bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();ev=cloth.evaluated_get(dg);m=ev.to_mesh()
  try:
   assert len(m.vertices)==len(Q) and len(m.polygons)==len(G);q=np.array([[v.co.x,v.co.z,-v.co.y] for v in m.vertices],dtype=float);assert np.isfinite(q).all()
  finally:ev.to_mesh_clear()
  if frame in [1,12,24,40,60,80,96]:
   row={'frame':frame,**measure(q)};rows.append(row);(out/f'sew-frame-{frame:03}.json').write_text(json.dumps({'positions':q[mapping].tolist(),'faces':F.tolist()},separators=(',',':'),allow_nan=False));print(frame,row['maxEdgeRatio'],row['p95EdgeRatio'],row['minEdgeRatio'],flush=True)
except Exception as e:errors.append(str(e))
m=measure(q);gate=not errors and len(rows)==7 and m['maxSeamGapMm']<=3 and m['maxEdgeRatio']<=1.6 and m['p95EdgeRatio']<=1.15 and m['minEdgeRatio']>=.5 and m['collapsedEdges']==0 and all(.85<=v<=1.15 for v in m['panelAreaRatios'].values());report={'tool':'Blender stock Cloth with original flat lengths and explicit preassembled coincident seams','blenderVersion':bpy.app.version_string,'attempt':'B','frames':rows,'final':m,'errors':errors,'drapeGate':bool(gate),'seconds':time.perf_counter()-start,'draftSha256':hashlib.sha256((out/'sew-draft.json').read_bytes()).hexdigest(),'scope':'offline form only; zero seam gaps are topological by construction, not an independent proof of sewing convergence; independent collision/fit gates required'}
(out/'sew-report.json').write_text(json.dumps(report,indent=2,allow_nan=False));(out/'sewn-assembled.json').write_text(json.dumps({'positions':q.tolist(),'faces':G.tolist()},separators=(',',':'),allow_nan=False));(out/'sewn-raw.json').write_text(json.dumps({'positions':q[mapping].tolist(),'faces':F.tolist()},separators=(',',':'),allow_nan=False))
with (out/'sewn-raw.obj').open('w') as fh:
 for x,y,z in q:fh.write(f'v {x:.9f} {y:.9f} {z:.9f}\n')
 for a,b,c in G:fh.write(f'f {a+1} {b+1} {c+1}\n')
baked=mesh('Actual evaluated integral cut',q,G.tolist());baked.data.materials.append(mat);cloth.hide_render=True;cloth.hide_set(True);bpy.ops.wm.save_as_mainfile(filepath=str(out/'integral-result.blend'));print(json.dumps(report['final'],indent=2))
if errors:raise RuntimeError('Integral drape interrupted; evidence retained')
