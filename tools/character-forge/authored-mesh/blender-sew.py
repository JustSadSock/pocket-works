"""Actual offline Blender Cloth sewing, not a Forge runtime simulation.
Use stock Blender 5.2.1, no plugins. Retain failed geometry and measurements.
"""
import bpy,json,math,sys,time,hashlib
import numpy as np
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:];out=Path(args[0]);source=json.loads(Path(args[1]).read_text());spec=json.loads((out/'sew-draft.json').read_text())
start=time.perf_counter();bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.render.fps=24;scene.frame_start=1;scene.frame_end=96
V=np.array(spec['vertices']);F=np.array(spec['faces']);E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],axis=1),axis=0);L=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1);pairs=np.array(spec['sewingEdges']);assert L.min()>0
def mesh(name,v,f,edges=[]):
 m=bpy.data.meshes.new(name);m.from_pydata([(float(x),float(-z),float(y)) for x,y,z in v],edges,f);m.update();ob=bpy.data.objects.new(name,m);scene.collection.objects.link(ob);return ob
b=source['parts'][0];body=mesh('Full CC0 source anatomy collision',np.array(b['positions']).reshape(-1,3),np.array(b['indices']).reshape(-1,3).tolist());body.modifiers.new('Anatomy collision','COLLISION');body.collision.thickness_outer=.002
cloth=mesh('Original eight flat panels with loose sewing springs',V,F.tolist(),spec['sewingEdges'])
assert len(cloth.data.vertices)==len(V) and len(cloth.data.polygons)==len(F)
loose={tuple(sorted(e.vertices)) for e in cloth.data.edges}-{tuple(x) for x in E};assert loose=={tuple(x) for x in pairs}
for name,panel in spec['panels'].items():cloth.vertex_groups.new(name=name).add(panel['vertices'],1.,'REPLACE')
mat=bpy.data.materials.new('Wool original');mat.diffuse_color=(.30,.28,.19,1);cloth.data.materials.append(mat)
mod=cloth.modifiers.new('Offline sewing and gravity drape','CLOTH');s=mod.settings;s.quality=8;s.mass=.3;s.tension_stiffness=35;s.compression_stiffness=35;s.shear_stiffness=20;s.bending_stiffness=.4;s.use_sewing_springs=True;s.sewing_force_max=20
col=mod.collision_settings;col.use_collision=True;col.distance_min=.003;col.use_self_collision=True;col.self_distance_min=.003;col.collision_quality=4;mod.point_cache.frame_start=1;mod.point_cache.frame_end=96
# First sew without gravity, then permit gravity to drape. No pins, no geometric post-fit.
for frame,gravity in [(1,0),(24,0),(40,-9.81),(96,-9.81)]:
 scene.gravity=(0,0,gravity);scene.keyframe_insert(data_path='gravity',frame=frame)
scene.frame_set(1);bpy.context.view_layer.objects.active=cloth;cloth.select_set(True)
cloth['sourceDraft']='sew-draft.json';cloth['scope']='offline shape generation only; no Dynamic Cloth capability';bpy.ops.wm.save_as_mainfile(filepath=str(out/'sewing-source.blend'))
def areas(v,f):q=v[f];return np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)/2
def evaluated():
 dg=bpy.context.evaluated_depsgraph_get();ev=cloth.evaluated_get(dg);m=ev.to_mesh()
 try:
  assert len(m.vertices)==len(V) and len(m.polygons)==len(F)
  return np.array([[p.co.x,p.co.z,-p.co.y] for p in m.vertices],dtype=float)
 finally:ev.to_mesh_clear()
def measure(q):
 assert q.shape==V.shape and np.isfinite(q).all()
 l=np.linalg.norm(q[E[:,0]]-q[E[:,1]],axis=1)/L;gap=np.linalg.norm(q[pairs[:,0]]-q[pairs[:,1]],axis=1);pa={}
 for name,panel in spec['panels'].items():
  f=np.array(panel['vertices'])[np.array(panel['faces'])];pa[name]=float(areas(q,f).sum()/areas(V,f).sum())
 seams={}
 for z in spec['seams']:
  a,b=np.array(z['a']),np.array(z['b']);seams[z['name']]={'originalLengthM':z['lengthM'],'sideALengthM':float(np.linalg.norm(np.diff(q[a],axis=0),axis=1).sum()),'sideBLengthM':float(np.linalg.norm(np.diff(q[b],axis=0),axis=1).sum()),'maxGapMm':float(np.linalg.norm(q[a]-q[b],axis=1).max()*1000)}
 return {'maxEdgeRatio':float(l.max()),'p95EdgeRatio':float(np.percentile(l,95)),'minEdgeRatio':float(l.min()),'collapsedEdges':int((l<.1).sum()),'maxSeamGapMm':float(gap.max()*1000),'p95SeamGapMm':float(np.percentile(gap,95)*1000),'panelAreaRatios':pa,'seams':seams}
rows=[];q=V.copy();errors=[]
try:
 for frame in range(1,97):
  scene.frame_set(frame);bpy.context.view_layer.update();q=evaluated()
  if frame in [1,12,24,40,60,80,96]:
   m=measure(q);rows.append({'frame':frame,**m});(out/f'sew-frame-{frame:03}.json').write_text(json.dumps({'positions':q.tolist(),'faces':F.tolist()},separators=(',',':'),allow_nan=False));print(frame,m['maxSeamGapMm'],m['maxEdgeRatio'],m['p95EdgeRatio'],flush=True)
except Exception as e:errors.append(str(e))
valid=len(rows)==7 and rows[-1]['frame']==96 and not errors
m=measure(q) if np.isfinite(q).all() else None
gate=bool(valid and m and m['maxSeamGapMm']<=3 and m['maxEdgeRatio']<=1.6 and m['p95EdgeRatio']<=1.15 and m['minEdgeRatio']>=.5 and m['collapsedEdges']==0 and all(.85<=v<=1.15 for v in m['panelAreaRatios'].values()))
report={'blenderVersion':bpy.app.version_string,'tool':'stock Blender Cloth sewing springs','license':'Blender GPL; original user geometry; full MakeHuman source CC0','draftSha256':hashlib.sha256((out/'sew-draft.json').read_bytes()).hexdigest(),'initialVertices':len(V),'initialTriangles':len(F),'looseSewingEdges':len(loose),'frames':rows,'errors':errors,'drapeGate':gate,'seconds':time.perf_counter()-start,'attempt':1,'note':'offline static form only, does not qualify skinning or runtime cloth'}
(out/'sew-report.json').write_text(json.dumps(report,indent=2,allow_nan=False))
if np.isfinite(q).all():
 (out/'sewn-raw.json').write_text(json.dumps({'positions':q.tolist(),'faces':F.tolist()},separators=(',',':')))
 with (out/'sewn-raw.obj').open('w') as fh:
  for x,y,z in q:fh.write(f'v {x:.9f} {y:.9f} {z:.9f}\n')
  for a,b,c in F:fh.write(f'f {a+1} {b+1} {c+1}\n')
 # Separate actual baked mesh; original flat editable source kept as its own .blend.
 baked=mesh('Baked evaluated Cloth result',q,F.tolist());baked.data.materials.append(mat);cloth.hide_render=True;cloth.hide_set(True);bpy.ops.wm.save_as_mainfile(filepath=str(out/'sewing-result.blend'))
print(json.dumps({'drapeGate':gate,'errors':errors,'final':m},indent=2),flush=True)
if errors:raise RuntimeError('Offline sewing interrupted; evidence retained')
