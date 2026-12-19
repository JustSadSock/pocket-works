"""One selected external author's scene; inventory, neutral reference images, original timeline exports.
No retargeting, no original-file edits, no production admission. Blender stock exporter.
"""
import bpy,sys,json,time,hashlib,math
from pathlib import Path
from mathutils import Vector
import numpy as np
start=time.perf_counter();args=sys.argv[sys.argv.index('--')+1:];out=Path(args[0]).resolve();out.mkdir(parents=True,exist_ok=True);source=Path(bpy.data.filepath);scene=bpy.context.scene
def bound(ob,rig):
 if any(m.type=='ARMATURE' and m.object==rig for m in ob.modifiers):return True
 p=ob.parent
 while p:
  if p==rig:return True
  p=p.parent
 return False
rigs=[o for o in scene.objects if o.type=='ARMATURE'];candidates=[]
for rig in rigs:
 meshes=[o for o in scene.objects if o.type=='MESH' and o.visible_get() and bound(o,rig)]
 candidates.append((sum(len(o.data.polygons) for o in meshes),rig,meshes))
inventory={'sourceFile':source.name,'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'blenderVersion':bpy.app.version_string,'author':'Danimal; underlying base mesh credits on original source page','license':'CC BY-SA 3.0; adapted asset retained under same license; no game integration','sourcePage':'https://lpc.opengameart.org/content/adventurer-militia-peasant-low-poly','objects':[{'name':o.name,'type':o.type,'visible':o.visible_get(),'parent':o.parent.name if o.parent else None,'polygons':len(o.data.polygons) if o.type=='MESH' else None} for o in scene.objects],'rigCandidates':[{'rig':rig.name,'visibleBoundMeshes':[o.name for o in ms],'polygons':n} for n,rig,ms in candidates],'sceneFrameRange':[scene.frame_start,scene.frame_end],'fps':scene.render.fps/scene.render.fps_base,'unitScale':scene.unit_settings.scale_length,'units':scene.unit_settings.system,'actions':[{'name':a.name,'range':list(a.frame_range)} for a in bpy.data.actions]}
(out/'source-inventory.json').write_text(json.dumps(inventory,indent=2))
assert candidates and max(x[0] for x in candidates)>0,'No visible skinned source candidate'
candidates.sort(key=lambda x:x[0],reverse=True);assert len(candidates)==1 or candidates[0][0]>candidates[1][0],'Ambiguous source rig; no arbitrary selection'
_,rig,meshes=candidates[0];assert rig.data.pose_position=='POSE','Source not in pose mode'
inventory['selectedRig']=rig.name;inventory['selectedMeshes']=[o.name for o in meshes];inventory['excludedMeshObjects']=[o.name for o in scene.objects if o.type=='MESH' and o not in meshes];inventory['bones']=[{'name':b.name,'parent':b.parent.name if b.parent else None,'head':list(b.head_local),'tail':list(b.tail_local),'matrixLocal':[list(x) for x in b.matrix_local],'deform':b.use_deform} for b in rig.data.bones]
inventory['meshDetails']=[]
for o in meshes:
 o.data.calc_loop_triangles();groups={g.index:g.name for g in o.vertex_groups};weights=[[(groups[x.group],x.weight) for x in v.groups if x.weight>0] for v in o.data.vertices];inventory['meshDetails'].append({'name':o.name,'vertices':len(o.data.vertices),'triangles':len(o.data.loop_triangles),'uvLayers':[x.name for x in o.data.uv_layers],'shapeKeys':[x.name for x in o.data.shape_keys.key_blocks] if o.data.shape_keys else [],'maxInfluences':max(map(len,weights),default=0),'unweightedVertices':sum(not w for w in weights),'materials':[{'name':m.name,'nodes':bool(m.use_nodes),'images':[n.image.name for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image] if m.use_nodes and m.node_tree else []} for m in o.data.materials if m],'modifiers':[m.type for m in o.modifiers]})
inventory['images']=[{'name':im.name,'size':list(im.size),'packed':bool(im.packed_file),'filepath':im.filepath} for im in bpy.data.images];(out/'source-inventory.json').write_text(json.dumps(inventory,indent=2))
def snapshot():
 dg=bpy.context.evaluated_depsgraph_get();data={}
 for o in meshes:
  ev=o.evaluated_get(dg);m=ev.to_mesh()
  try:
   m.calc_loop_triangles();v=np.array([list(ev.matrix_world@p.co) for p in m.vertices]);f=np.array([list(p.vertices) for p in m.loop_triangles],dtype=int);e=np.array([list(x.vertices) for x in m.edges],dtype=int);assert len(v) and len(f) and np.isfinite(v).all();data[o.name]=(v,f,e)
  finally:ev.to_mesh_clear()
 return data
def render_reference():
 # Source geometry and restored original packed UV texture; material reconstruction is separately recorded.
 scene.render.engine='BLENDER_WORKBENCH';scene.display.shading.light='STUDIO';scene.display.shading.color_type='TEXTURE';scene.display.shading.show_shadows=True;scene.display.shading.show_cavity=True;scene.display.shading.background_type='WORLD';scene.world.color=(.15,.15,.15)
 for o in scene.objects:
  if o.type=='MESH' and o not in meshes:o.hide_render=True
 p=np.concatenate([v for v,f,e in snapshot().values()]);lo=p.min(0);hi=p.max(0);center=Vector((lo+hi)/2);height=max(hi-lo);assert height>0
 camdata=bpy.data.cameras.new('Reference camera');cam=bpy.data.objects.new('Reference camera',camdata);scene.collection.objects.link(cam);scene.camera=cam;camdata.type='ORTHO';camdata.ortho_scale=height*1.18;camdata.clip_end=max(100,height*10)
 for name,angle in [('front',0),('quarter',.65),('side',math.pi/2)]:
  cam.location=center+Vector((math.sin(angle)*height*2,-math.cos(angle)*height*2,height*.10));cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();scene.render.resolution_x=scene.render.resolution_y=512;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=str(out/f'source-{name}.png');bpy.ops.render.render(write_still=True)
 # Render the identical source camera at actual game-scale resolutions.
 for size in [32,64,128,256]:
  scene.render.resolution_x=scene.render.resolution_y=size;scene.render.filepath=str(out/f'source-scale-{size}.png');bpy.ops.render.render(write_still=True)
 return {'bounds': [lo.tolist(),hi.tolist()],'rawHeightBlenderUnits':float(hi[2]-lo[2])}
# A pre-2.50 file must be loaded by Blender <=4.5 to recover legacy animation.
assert bpy.app.version[:2]==(4,5),'Use the compatible legacy animation loader'
samples=[]
for frame in [1,105,210,395,400,405,410,415]:
 scene.frame_set(frame);bpy.context.view_layer.update();samples.append({'frame':frame,'bones':{b.name:[list(x) for x in b.matrix] for b in rig.pose.bones}})
def movement(x,y):return max(float(np.linalg.norm(np.array(x['bones'][k])-np.array(y['bones'][k]))) for k in x['bones'])
walkMotion=max(movement(samples[3],s) for s in samples[4:]);inventory['legacyMotionRecovery']={'samples':samples,'maxWalkBoneMatrixDifference':walkMotion,'sourceLoader':bpy.app.version_string};(out/'source-inventory.json').write_text(json.dumps(inventory,indent=2))
assert walkMotion>1e-5,'Original legacy Walk not recovered; do not export a static substitute'
scene.frame_set(1);bpy.ops.wm.save_as_mainfile(filepath=str(out/'legacy-converted.blend'))
# Legacy Blender Internal material can lose the texture node connection. Restore
# only the actual single packed author texture on its original UVs in a copy.
images=[im for im in bpy.data.images if im.name.lower()=='militia-texture.jpg' and im.packed_file]
assert len(images)==1,'Missing exact author packed texture'
image=images[0];inventory['textureRecovery']={'name':image.name,'packedSha256':hashlib.sha256(bytes(image.packed_file.data)).hexdigest(),'source':'original packed image and original UV; reconstructed base-color node only, no invented PBR maps','originalNodeMaterials':inventory['meshDetails']}
for o in meshes:
 assert o.data.uv_layers,'No source UV: '+o.name
 for m in o.data.materials:
  if not m:continue
  m.use_nodes=True;nodes=m.node_tree.nodes;links=m.node_tree.links
  bs=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
  assert bs,'No Principled material after legacy conversion'
  tex=next((n for n in nodes if n.type=='TEX_IMAGE' and n.image==image),None)
  if tex is None:tex=nodes.new('ShaderNodeTexImage');tex.image=image
  links.new(tex.outputs['Color'],bs.inputs['Base Color']);nodes.active=tex
bpy.ops.wm.save_as_mainfile(filepath=str(out/'source-texture-restored.blend'))
inventory['visualReference']=render_reference();(out/'source-inventory.json').write_text(json.dumps(inventory,indent=2))
rig.data.pose_position='REST';bpy.context.view_layer.update();rest=snapshot();rig.data.pose_position='POSE';bpy.context.view_layer.update()
base={}
for name,(v,f,e) in rest.items():
 L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);base[name]=(f,e,L)
 np.savez_compressed(out/('bind-'+str(len(base))+'.npz'),positions=v,triangles=f,edges=e)
# Author-documented legacy timeline, no retargeting or invented semantic contacts.
clips={'idle':(1,210),'walk':(395,415)};rows=[];references={};exports=[]
for label,(lo,hi) in clips.items():
 for k in range(385):
  f=lo+(hi-lo)*k/384;scene.frame_set(math.floor(f),subframe=f-math.floor(f));now=snapshot();r={'clip':label,'phase':k/384,'meshes':[]}
  for name,(v,tri,e) in now.items():
   bt,be,L=base[name];assert np.array_equal(tri,bt) and np.array_equal(e,be),'Changing evaluated topology; cannot compare strain';valid=L>1e-6;q=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)[valid]/L[valid];r['meshes'].append({'name':name,'max':float(q.max()),'p95':float(np.percentile(q,95)),'collapsed':int((q<.1).sum()),'shortBindEdges':int((~valid).sum()),'minZ':float(v[:,2].min())})
  rows.append(r)
  if k in [0,96,192,288,384]:
   p=np.concatenate([v for v,_,_ in now.values()]);references[f'{label}-{k}']=p;np.savez_compressed(out/f'{label}-source-{k}.npz',points=p,triangles=sum(len(f) for _,f,_ in now.values()))
 (out/'source-motion.json').write_text(json.dumps({'rows':rows,'scope':'source evaluated edges in Blender, 385 samples per clip, no source contact targets or collision classification yet; no admission'},separators=(',',':')))
 # Keep the source untouched on disk; stock scene-mode export for each documented range.
 scene.frame_start=lo;scene.frame_end=hi;scene.frame_set(lo)
 for o in bpy.context.selected_objects:o.select_set(False)
 selected=set(meshes+[rig])
 for o in list(selected):
  p=o.parent
  while p:selected.add(p);p=p.parent
 for o in selected:o.hide_set(False);o.select_set(True)
 bpy.context.view_layer.objects.active=rig
 props=bpy.ops.export_scene.gltf.get_rna_type().properties.keys();opts={'filepath':str(out/(label+'-original.glb')),'export_format':'GLB','use_selection':True,'export_animations':True,'export_animation_mode':'SCENE','export_frame_range':True,'export_force_sampling':True,'export_all_influences':True,'export_yup':True}
 assert all(k in props for k in opts),'Stock exporter option missing'
 a=time.perf_counter();res=bpy.ops.export_scene.gltf(**opts);assert 'FINISHED' in res;exports.append({'clip':label,'seconds':time.perf_counter()-a})
 # Export again for byte determinism, do not overwrite the original.
 opts['filepath']=str(out/(label+'-repeat.glb'));bpy.ops.export_scene.gltf(**opts)
 exports[-1]['byteIdentical']=(out/(label+'-original.glb')).read_bytes()==(out/(label+'-repeat.glb')).read_bytes()
(out/'source-export.json').write_text(json.dumps({'exports':exports,'seconds':time.perf_counter()-start,'scope':'legacy source baseline exports separated by authored timeline ranges; not a single production character, no new rig or animation'},indent=2))
