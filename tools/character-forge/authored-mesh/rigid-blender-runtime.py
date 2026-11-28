"""Actual Blender import of final multi-animation GLB. Independent rigid vertex-cloud comparison."""
import bpy,json,os,math
from pathlib import Path
from mathutils import Vector
from mathutils.kdtree import KDTree
out=Path(os.environ['CHARACTER_EVIDENCE']);samples=json.loads((out/'runtime-samples.json').read_text());rows=[];errors=[]
def cv(v):return Vector((v.x,v.z,-v.y))
def tree(points):
 t=KDTree(len(points))
 for i,p in enumerate(points):t.insert(Vector(p),i)
 t.balance();return t
def match_track(track,action):
 return track.name.lower()==action or any(s.action and (s.action.name.lower()==action or any(s.action.name.lower().startswith(action+c) for c in [' ','_','.','|'])) for s in track.strips)
try:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(out/'rigid-surface-study.glb'),merge_vertices=False)
 scene=bpy.context.scene;rigid=[o for o in scene.objects if o.type=='MESH' and not any(m.type=='ARMATURE' for m in o.modifiers)];assert rigid,'No independent rigid mesh objects';animated=[o for o in scene.objects if o.animation_data and len(o.animation_data.nla_tracks)]
 assert animated,'No imported NLA tracks'
 for row in samples['rows']:
  action=row['action'];phase=row['phase'];ranges=[]
  for ob in animated:
   ad=ob.animation_data;ts=[t for t in ad.nla_tracks if match_track(t,action)]
   if len(ts)!=1:raise RuntimeError('Unambiguous imported clip missing for '+ob.name+': '+str([t.name for t in ad.nla_tracks]))
   ad.action=None
   for t in ad.nla_tracks:t.mute=t!=ts[0]
   for strip in ts[0].strips:ranges.append((float(strip.frame_start),float(strip.frame_end)))
  lo=min(a for a,b in ranges);hi=max(b for a,b in ranges);frame=lo+(hi-lo)*phase;scene.frame_set(math.floor(frame),subframe=frame-math.floor(frame));bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();actual=[]
  for ob in rigid:
   ev=ob.evaluated_get(dg);m=ev.to_mesh();actual.extend(cv(ev.matrix_world@v.co) for v in m.vertices);ev.to_mesh_clear()
  expected=[p['position'] for part in row['parts'] if part['rigid'] for p in part['points']];assert expected and actual
  a=tree(actual);b=tree(expected);f=max(a.find(Vector(v))[2] for v in expected)*1000;rev=max(b.find(v)[2] for v in actual)*1000
  rows.append({'action':action,'phase':phase,'rawVertices':len(expected),'blenderVertices':len(actual),'rawToBlenderMm':f,'blenderToRawMm':rev,'frame':frame})
except Exception as e:errors.append(str(e))
report={'rows':rows,'errors':errors,'gate':not errors and len(rows)==len(samples['rows']) and all(max(x['rawToBlenderMm'],x['blenderToRawMm'])<=.5 for x in rows),'scope':'actual final GLB Blender NLA clip selection, bidirectional rigid vertex-cloud agreement; not stable vertex identity, not cross-fade or continuous qualification'}
(out/'p07-blender-runtime.json').write_text(json.dumps(report,indent=2));print(report)
if not report['gate']:raise RuntimeError('Blender rigid playback unqualified')
