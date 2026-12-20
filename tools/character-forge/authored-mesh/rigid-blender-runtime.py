"""Final GLB rigid playback; exact node inventory, primitive coverage and two-way 0.5 mm checks.

The original input bytes are not modified. The normal Blender import is audited;
a second import with custom bone shapes disabled is an independent origin control.
No hidden character geometry is exempted.
"""
import bpy,json,os,math,struct,hashlib
from pathlib import Path
from collections import Counter,defaultdict
from mathutils import Vector
from mathutils.kdtree import KDTree

out=Path(os.environ['CHARACTER_EVIDENCE'])
report={'rows':[],'errors':[],'negativeControls':{},'gate':False}
LIMIT=.5
def require(ok,message):
 if not ok:raise RuntimeError(message)
def cv(v):return Vector((v.x,v.z,-v.y))
def tree(points):
 require(bool(points),'Empty point cloud')
 t=KDTree(len(points))
 for i,p in enumerate(points):t.insert(Vector(p),i)
 t.balance();return t
def compare(expected,actual):
 require(len(expected)==len(actual),f'Vertex count mismatch {len(expected)} != {len(actual)}')
 a=tree(actual);b=tree(expected)
 f=max(a.find(Vector(v))[2] for v in expected)*1000
 rev=max(b.find(Vector(v))[2] for v in actual)*1000
 return {'rawVertices':len(expected),'blenderVertices':len(actual),'rawToBlenderMm':f,'blenderToRawMm':rev,'gate':max(f,rev)<=LIMIT}
def match_track(track,action):
 return track.name.lower()==action or any(s.action and (s.action.name.lower()==action or any(s.action.name.lower().startswith(action+c) for c in [' ','_','.','|'])) for s in track.strips)
def manifest(doc):
 # All mesh nodes must be reachable in this single scene. Names are unique for this
 # qualified contract. No unknown mesh object or duplicate name is accepted.
 require(len(doc['scenes'])==1,'Expected one scene')
 seen=set()
 def visit(i):
  require(i not in seen,'Repeated/cyclic node');seen.add(i)
  for j in doc['nodes'][i].get('children',[]):visit(j)
 for i in doc['scenes'][doc.get('scene',0)]['nodes']:visit(i)
 result={}
 for i,node in enumerate(doc['nodes']):
  if 'mesh' not in node:continue
  name=node['name'];require(i in seen and name not in result,'Unreachable or duplicate mesh node '+name)
  pp=[]
  for k,p in enumerate(doc['meshes'][node['mesh']]['primitives']):
   require(p.get('mode',4)==4,'Non-triangle primitive')
   count=doc['accessors'][p['attributes']['POSITION']]['count'];index_count=doc['accessors'][p['indices']]['count']
   require(index_count%3==0,'Invalid triangle index count')
   pp.append({'primitive':k,'name':p['extras']['part'],'material':doc['materials'][p['material']]['name'],'vertices':count,'triangles':index_count//3})
  require(len({x['name'] for x in pp})==len(pp),'Duplicate primitive identities')
  result[name]={'node':i,'mesh':node['mesh'],'rigid':'skin' not in node,'primitives':pp}
 return result
def inventory(scene,expected):
 refs=defaultdict(list)
 for arm in scene.objects:
  if arm.type=='ARMATURE':
   for pb in arm.pose.bones:
    if pb.custom_shape is not None:refs[pb.custom_shape.as_pointer()].append(arm.name+'/'+pb.name)
 actual={};helpers=[]
 for ob in scene.objects:
  if ob.type!='MESH':continue
  if ob.name in expected:
   require(ob.name not in actual,'Duplicate imported mesh '+ob.name)
   require(not refs.get(ob.as_pointer()),'Source mesh reused as bone shape '+ob.name)
   has_armature=any(m.type=='ARMATURE' for m in ob.modifiers)
   require(has_armature!=expected[ob.name]['rigid'],'Unexpected skin/rigid type '+ob.name)
   actual[ob.name]=ob;continue
  users=refs.get(ob.as_pointer(),[])
  col=list(ob.users_collection)
  # Exempt only actual pose-bone custom-shape objects in hidden collections,
  # not arbitrary meshes with no modifier or arbitrary hidden meshes.
  require(bool(users) and bool(col) and all(c.hide_viewport and c.hide_render for c in col) and not ob.animation_data and not ob.modifiers,
          'Unexpected non-source mesh '+ob.name)
  helpers.append({'name':ob.name,'mesh':ob.data.name,'vertices':len(ob.data.vertices),'polygons':len(ob.data.polygons),'collections':[c.name for c in col],'customShapeBoneReferences':users,'proof':'pose_bone.custom_shape identity; hidden render/viewport collections; no animation/modifiers; not a source mesh node'})
 require(set(actual)==set(expected),'Missing source mesh nodes '+str(sorted(set(expected)-set(actual))))
 return actual,helpers
def primitive_ids(ob,info):
 # Blender merges a glTF mesh's primitives into one mesh datablock.
 # Here each rigid primitive has a unique material within its node.
 # Skin primitives may share materials: validate all triangle counts by material
 # there, without pretending to have per-primitive skinned vertex identity.
 ob.data.calc_loop_triangles();slots=[m.name if m else None for m in ob.data.materials]
 by_material=defaultdict(list)
 for tri in ob.data.loop_triangles:by_material[slots[tri.material_index]].append(tuple(tri.vertices))
 target=Counter()
 for p in info['primitives']:target[p['material']]+=p['triangles']
 require(Counter({k:len(v) for k,v in by_material.items()})==target,'Primitive material/triangle coverage mismatch '+ob.name)
 if not info['rigid']:return {}
 require(len(target)==len(info['primitives']),'Ambiguous rigid primitive materials '+ob.name)
 ids={p['name']:sorted({i for tri in by_material[p['material']] for i in tri}) for p in info['primitives']}
 for p in info['primitives']:require(len(ids[p['name']])==p['vertices'],'Rigid primitive vertex mismatch '+p['name'])
 allids=[i for v in ids.values() for i in v]
 require(len(allids)==len(set(allids))==len(ob.data.vertices) and set(allids)==set(range(len(ob.data.vertices))),'Unaccounted or shared rigid mesh vertices '+ob.name)
 return ids
def import_scene(disable):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(out/'rigid-surface-study.glb'),merge_vertices=False,disable_bone_shape=disable)
 return bpy.context.scene
def signature(actual,expected):
 return {name:{'node':info['node'],'mesh':info['mesh'],'rigid':info['rigid'],'vertices':len(actual[name].data.vertices),'polygons':len(actual[name].data.polygons),'primitives':info['primitives'],'primitiveVertexIds':primitive_ids(actual[name],info)} for name,info in expected.items()}
def sample_expected(row,expected):
 parts={p['name']:p for p in row['parts']};flat=[p for info in expected.values() for p in info['primitives']]
 require(len(parts)==len(row['parts'])==len(flat) and set(parts)=={p['name'] for p in flat},'Sample component inventory mismatch')
 result={}
 for name,info in expected.items():
  for p in info['primitives']:
   s=parts[p['name']];require(s['count']==p['vertices'] and s['rigid']==info['rigid'],'Sample manifest mismatch '+p['name'])
   if info['rigid']:
    require(len(s['points'])==p['vertices'] and {x['index'] for x in s['points']}==set(range(p['vertices'])),'Incomplete rigid samples')
    result[p['name']]=[x['position'] for x in s['points']]
 return result
def pose_scene(scene,row):
 animated=[o for o in scene.objects if o.animation_data and len(o.animation_data.nla_tracks)]
 require(bool(animated),'No imported NLA tracks');ranges=[]
 for ob in animated:
  ad=ob.animation_data;ts=[t for t in ad.nla_tracks if match_track(t,row['action'])]
  require(len(ts)==1,'Unambiguous imported clip missing for '+ob.name+': '+str([t.name for t in ad.nla_tracks]))
  ad.action=None
  for t in ad.nla_tracks:t.mute=t!=ts[0]
  for strip in ts[0].strips:ranges.append((float(strip.frame_start),float(strip.frame_end)))
 lo=min(a for a,b in ranges);hi=max(b for a,b in ranges);frame=lo+(hi-lo)*row['phase']
 scene.frame_set(math.floor(frame),subframe=frame-math.floor(frame));bpy.context.view_layer.update()
 return frame
def evaluate(scene,row,expected,actual,mapping):
 frame=pose_scene(scene,row);dg=bpy.context.evaluated_depsgraph_get();raw=sample_expected(row,expected);parts={}
 for name,info in expected.items():
  if not info['rigid']:continue
  ob=actual[name];ev=ob.evaluated_get(dg);mesh=ev.to_mesh()
  try:
   require(len(mesh.vertices)==len(ob.data.vertices),'Evaluated rigid topology changed '+name)
   for p in info['primitives']:
    points=[cv(ev.matrix_world@mesh.vertices[i].co) for i in mapping[name]['primitiveVertexIds'][p['name']]]
    parts[p['name']]=compare(raw[p['name']],points)
  finally:ev.to_mesh_clear()
 require(set(parts)==set(raw),'Missing/extra rigid primitive at playback')
 return {'action':row['action'],'phase':row['phase'],'frame':frame,'rawVertices':sum(x['rawVertices'] for x in parts.values()),'blenderVertices':sum(x['blenderVertices'] for x in parts.values()),'rawToBlenderMm':max(x['rawToBlenderMm'] for x in parts.values()),'blenderToRawMm':max(x['blenderToRawMm'] for x in parts.values()),'parts':parts,'gate':all(x['gate'] for x in parts.values())}
def negative_controls(scene,expected,actual,mapping,row):
 # Real imported-object mutations; no artificial mock cloud only.
 rigid=next(name for name,info in expected.items() if info['rigid'])
 ob=actual[rigid];result={}
 def rejected(label,fn):
  try:fn()
  except RuntimeError as e:result[label]={'rejected':True,'reason':str(e)}
  else:raise RuntimeError('Negative control escaped: '+label)
 oldname=ob.name
 try:
  ob.name='audit_missing_source_node'
  rejected('missingOrRenamedNode',lambda:inventory(scene,expected))
 finally:ob.name=oldname
 # Actually unlink the mesh from the scene, then restore its exact collections.
 cols=list(ob.users_collection)
 try:
  for c in cols:c.objects.unlink(ob)
  rejected('missingComponent',lambda:inventory(scene,expected))
 finally:
  for c in cols:c.objects.link(ob)
 extra=ob.copy();extra.data=ob.data.copy();extra.name='audit_extra_character_mesh';scene.collection.objects.link(extra)
 try:rejected('extraComponent',lambda:inventory(scene,expected))
 finally:
  data=extra.data;bpy.data.objects.remove(extra,do_unlink=True)
  if data.users==0:bpy.data.meshes.remove(data)
 # A real 10 mm displacement of mesh coordinates survives NLA and should
 # be rejected by the same per-primitive forward/reverse gate.
 v0=[v.co.copy() for v in ob.data.vertices]
 try:
  for v in ob.data.vertices:v.co.x+=.01
  ob.data.update();bpy.context.view_layer.update()
  z=evaluate(scene,row,expected,actual,mapping)
  require(not z['gate'],'Wrongly transformed component escaped')
  result['wrongTransform']={'rejected':True,'forwardMm':z['rawToBlenderMm'],'reverseMm':z['blenderToRawMm']}
 finally:
  for v,p in zip(ob.data.vertices,v0):v.co=p
  ob.data.update();bpy.context.view_layer.update()
 require(evaluate(scene,row,expected,actual,mapping)['gate'],'Control restoration failed')
 return result
try:
 blob=(out/'rigid-surface-study.glb').read_bytes()
 require(struct.unpack_from('<III',blob)==(0x46546c67,2,len(blob)),'Invalid GLB header')
 length,kind=struct.unpack_from('<II',blob,12);require(kind==0x4e4f534a,'Invalid JSON chunk');doc=json.loads(blob[20:20+length])
 expected=manifest(doc);samples=json.loads((out/'runtime-samples.json').read_text())
 report['glbSha256']=hashlib.sha256(blob).hexdigest();report['samplesSha256']=hashlib.sha256((out/'runtime-samples.json').read_bytes()).hexdigest()
 report['sourceManifest']=expected;report['blenderVersion']=bpy.app.version_string
 # Reproduce normal import, prove helper provenance by object identity.
 scene=import_scene(False);actual,helpers=inventory(scene,expected);mapping=signature(actual,expected)
 report['normalImport']={'objects':mapping,'excludedHelpers':helpers,'excludedVertices':sum(x['vertices'] for x in helpers)}
 for row in samples['rows']:report['rows'].append(evaluate(scene,row,expected,actual,mapping))
 require(all(x['gate'] for x in report['rows']),'Normal-import per-primitive playback mismatch')
 report['negativeControls']=negative_controls(scene,expected,actual,mapping,samples['rows'][7])
 # Prove the excluded geometry is importer-created, not from a GLB mesh:
 # disable only bone shapes and require identical complete character inventory.
 scene=import_scene(True);actual2,helpers2=inventory(scene,expected);mapping2=signature(actual2,expected)
 report['noBoneShapeImport']={'objects':mapping2,'excludedHelpers':helpers2,'excludedVertices':sum(x['vertices'] for x in helpers2),'rows':[]}
 require(not helpers2 and mapping==mapping2,'Bone-shape toggle altered character inventory')
 for row in samples['rows']:report['noBoneShapeImport']['rows'].append(evaluate(scene,row,expected,actual2,mapping2))
 require(all(x['gate'] for x in report['noBoneShapeImport']['rows']),'No-bone-shape playback mismatch')
 # Exact archived P0.7 regression: original 267 versus 225, 42 extras.
 if report['glbSha256']=='45967c85711daf81e1d199b71da7c797b2c3eaf91315406ba9a0da3de4edcf5a':
  require(sum(x['vertices'] for x in helpers)==42 and all(x['rawVertices']==225 for x in report['rows']),'Archived 42-vertex discrepancy not reproduced')
 require(len(report['rows'])==len(samples['rows'])>0 and len(report['negativeControls'])==4,'Incomplete audit')
 report['gate']=True
except Exception as e:report['errors'].append(str(e))
report['scope']='Actual final GLB; exact source mesh node inventory, rigid primitive material/triangle identity and per-primitive bidirectional vertex-cloud agreement at 0.5 mm, default and bone-shape-disabled imports; sampled NLA clip switches and off-key states, not cross-fade or accumulated game root motion. Skin mesh inventory checked, not a new Blender skin fidelity qualification.'
(out/'p07-blender-runtime.json').write_text(json.dumps(report,indent=2));print(json.dumps({'gate':report['gate'],'errors':report['errors'],'negativeControls':report['negativeControls'],'normalImportHelpers':report.get('normalImport',{}).get('excludedHelpers',[]),'rows':report['rows']},indent=2))
if not report['gate']:raise RuntimeError('Blender rigid playback unqualified')
