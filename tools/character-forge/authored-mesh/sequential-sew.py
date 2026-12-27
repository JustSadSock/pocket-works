"""Attempt A. Stock Blender Cloth; separate torso and sleeves, then join.
Original flat spring lengths retained across stages by an explicit rest shape key.
No forced weld, no Core dependency, no runtime cloth admission.
"""
import bpy,json,math,sys,time
import numpy as np
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:];out=Path(args[0]).resolve();src=json.loads(Path(args[1]).read_text());draft=json.loads((out/'sew-draft.json').read_text());plan=json.loads((out/'sequential-plan.json').read_text());V=np.array(draft['vertices']);F=np.array(draft['faces']);Q=np.array(plan['vertices']);pairs=np.array(draft['sewingEdges']);panels=draft['panels'];E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],axis=1),axis=0);L=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1);assert max(abs(np.linalg.norm(Q[E[:,0]]-Q[E[:,1]],axis=1)-L))<1e-8;start=time.perf_counter();rows=[];stages=[];errors=[]
def cv(v):return [(float(x),float(-z),float(y)) for x,y,z in v]
def mesh(name,v,f,edges=[]):
 m=bpy.data.meshes.new(name);m.from_pydata(cv(v),edges,f);m.update();ob=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(ob);return ob
def areas(v,f):
 a=v[f];return np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1)/2
def measure(q,ids=None,selected=None):
 e=E if ids is None else E[np.isin(E,ids).all(1)];l=np.linalg.norm(q[e[:,0]]-q[e[:,1]],axis=1)/np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1);pa={};ss={}
 for name in (panels if selected is None else selected['panels']):
  p=panels[name];f=np.array(p['vertices'])[np.array(p['faces'])];pa[name]=float(areas(q,f).sum()/areas(V,f).sum())
 for s in draft['seams']:
  if selected is not None and s['name'] not in selected['seams']:continue
  a,b=np.array(s['a']),np.array(s['b']);ss[s['name']]={'originalLengthM':s['lengthM'],'sideALengthM':float(np.linalg.norm(np.diff(q[a],axis=0),axis=1).sum()),'sideBLengthM':float(np.linalg.norm(np.diff(q[b],axis=0),axis=1).sum()),'maxGapMm':float(np.linalg.norm(q[a]-q[b],axis=1).max()*1000)}
 return {'maxEdgeRatio':float(l.max()),'p95EdgeRatio':float(np.percentile(l,95)),'minEdgeRatio':float(l.min()),'collapsedEdges':int((l<.1).sum()),'maxSeamGapMm':max(s['maxGapMm'] for s in ss.values()),'panelAreaRatios':pa,'seams':ss}
try:
 for stage in plan['stages']:
  st=time.perf_counter();tag=stage['name'];ids=np.array(sorted(i for n in stage['panels'] for i in panels[n]['vertices']));remap=np.full(len(V),-1);remap[ids]=np.arange(len(ids));faces=F[np.isin(F,ids).all(1)];edges=sorted(set(tuple(sorted((int(a),int(b)))) for s in draft['seams'] if s['name'] in stage['seams'] for a,b in zip(s['a'],s['b'])));assert all(remap[list(x)].min()>=0 for x in edges)
  bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.render.fps=24;scene.frame_start=1;scene.frame_end=stage['frames'];b=src['parts'][0];body=mesh('Full source anatomy',np.array(b['positions']).reshape(-1,3),np.array(b['indices']).reshape(-1,3).tolist());body.modifiers.new('Anatomy collision','COLLISION');body.collision.thickness_outer=.002
  cloth=mesh(tag,Q[ids],remap[faces].tolist(),remap[np.array(edges)].tolist());cloth.shape_key_add(name='Stage initial');rest=cloth.shape_key_add(name='Original flat spring lengths');rest.value=0
  for i,v in enumerate(cv(V[ids])):rest.data[i].co=v
  for name in stage['panels']:cloth.vertex_groups.new(name=name).add(remap[panels[name]['vertices']].tolist(),1.,'REPLACE')
  mod=cloth.modifiers.new('Sequential offline sewing','CLOTH');s=mod.settings;s.quality=8;s.mass=.3;s.tension_stiffness=35;s.compression_stiffness=35;s.shear_stiffness=20;s.bending_stiffness=.4;s.use_sewing_springs=True;s.sewing_force_max=20;s.rest_shape_key=rest;assert s.rest_shape_key==rest
  col=mod.collision_settings;col.use_collision=True;col.distance_min=.003;col.use_self_collision=True;col.self_distance_min=.003;col.collision_quality=4;mod.point_cache.frame_start=1;mod.point_cache.frame_end=stage['frames']
  for k,val in [(1,0),(12,0),(24,-9.81 if stage['gravity'] else 0),(stage['frames'],-9.81 if stage['gravity'] else 0)]:scene.gravity=(0,0,val);scene.keyframe_insert(data_path='gravity',frame=k)
  scene.frame_set(1);bpy.context.view_layer.objects.active=cloth;cloth.select_set(True);bpy.ops.wm.save_as_mainfile(filepath=str(out/(tag+'-source.blend')))
  q=Q.copy();sr=[]
  for frame in range(1,stage['frames']+1):
   scene.frame_set(frame);bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();ev=cloth.evaluated_get(dg);m=ev.to_mesh()
   try:
    assert len(m.vertices)==len(ids) and len(m.polygons)==len(faces);q[ids]=np.array([[v.co.x,v.co.z,-v.co.y] for v in m.vertices]);assert np.isfinite(q).all()
   finally:ev.to_mesh_clear()
   if frame in {1,12,24,36,stage['frames']}:
    r={'stage':tag,'frame':frame,**measure(q,ids,stage)};sr.append(r);rows.append(r);(out/f'sew-frame-{len(rows):03}.json').write_text(json.dumps({'positions':q.tolist(),'faces':F.tolist()},separators=(',',':'),allow_nan=False));print(tag,frame,r['maxSeamGapMm'],r['maxEdgeRatio'],flush=True)
  Q=q;stages.append({'name':tag,'vertices':len(ids),'faces':len(faces),'sewingEdges':len(edges),'rows':sr,'seconds':time.perf_counter()-st});baked=mesh('Actual evaluated '+tag,Q[ids],remap[faces].tolist());cloth.hide_render=True;cloth.hide_set(True);bpy.ops.wm.save_as_mainfile(filepath=str(out/(tag+'-result.blend')))
except Exception as e:errors.append(str(e))
m=measure(Q);gate=not errors and len(stages)==4 and m['maxSeamGapMm']<=3 and m['maxEdgeRatio']<=1.6 and m['p95EdgeRatio']<=1.15 and m['minEdgeRatio']>=.5 and m['collapsedEdges']==0 and all(.85<=v<=1.15 for v in m['panelAreaRatios'].values());report={'tool':'Blender stock Cloth staged sewing with original rest shape','blenderVersion':bpy.app.version_string,'attempt':'A','stages':stages,'frames':rows,'final':m,'errors':errors,'drapeGate':bool(gate),'seconds':time.perf_counter()-start,'scope':'offline shape only; no qualified dynamic cloth'};(out/'sew-report.json').write_text(json.dumps(report,indent=2,allow_nan=False));(out/'sewn-raw.json').write_text(json.dumps({'positions':Q.tolist(),'faces':F.tolist()},separators=(',',':')))
with (out/'sewn-raw.obj').open('w') as fh:
 for x,y,z in Q:fh.write(f'v {x:.9f} {y:.9f} {z:.9f}\n')
 for a,b,c in F:fh.write(f'f {a+1} {b+1} {c+1}\n')
if errors:raise RuntimeError('Sequential sewing interrupted; evidence retained')
