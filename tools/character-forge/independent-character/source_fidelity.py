"""Re-import exact admitted GLB in Blender, compare evaluated source point sets.
World-space distance, triangle count and animation range; not vertex-identity or skin/contact qualification.
"""
import bpy,sys,json,math,time
from pathlib import Path
import numpy as np
from mathutils.kdtree import KDTree
args=sys.argv[sys.argv.index('--')+1:];root=Path(args[0]).resolve();rows=[]
def tree(points):
 t=KDTree(len(points))
 for i,p in enumerate(points):t.insert(p,i)
 t.balance();return t
for label in ['idle','walk']:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(root/(label+'-admitted.glb')));scene=bpy.context.scene;meshes=[o for o in scene.objects if o.type=='MESH' and not any(o==b.custom_shape for a in scene.objects if a.type=='ARMATURE' for b in a.pose.bones)]
 assert meshes;actions=[a for a in bpy.data.actions if a.users>0];assert actions,'No imported animation action'
 lo=min(float(a.frame_range[0]) for a in actions);hi=max(float(a.frame_range[1]) for a in actions);assert hi>lo
 for k in [0,96,192,288,384]:
  f=lo+(hi-lo)*k/384;scene.frame_set(math.floor(f),subframe=f-math.floor(f));bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();pts=[];tri=0
  for o in meshes:
   ev=o.evaluated_get(dg);m=ev.to_mesh()
   try:m.calc_loop_triangles();pts.extend([list(ev.matrix_world@p.co) for p in m.vertices]);tri+=len(m.loop_triangles)
   finally:ev.to_mesh_clear()
  q=np.array(pts);src=np.load(root/f'{label}-source-{k}.npz');p=src['points'];a,b=tree(p),tree(q);forward=np.array([b.find(x)[2] for x in p]);reverse=np.array([a.find(x)[2] for x in q]);rows.append({'clip':label,'phase':k/384,'sourceVertices':len(p),'importVertices':len(q),'sourceTriangles':int(src['triangles']),'importTriangles':tri,'forwardMaxBlenderUnits':float(forward.max()),'reverseMaxBlenderUnits':float(reverse.max()),'forwardP95':float(np.percentile(forward,95)),'reverseP95':float(np.percentile(reverse,95))})
report={'rows':rows,'scope':'same Blender world coordinate system, source vs accepted GLB point-set comparison, duplicate UV vertices may differ; no full topology identity or metre calibration claim','pointSetControl':all(max(r['forwardMaxBlenderUnits'],r['reverseMaxBlenderUnits'])<=.0005 and r['sourceTriangles']==r['importTriangles'] for r in rows),'productionAccepted':False};(root/'source-fidelity.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if not report['pointSetControl']:raise RuntimeError('Source to GLB point set control failed')
