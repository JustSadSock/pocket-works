"""Optional external Blender edit scene and geometry round-trip.
Run in Blender after pattern_tailoring.py. No physics or fit qualification claim.
"""
import bpy,json,sys,math,time
from pathlib import Path
from mathutils import Vector
root=Path(sys.argv[sys.argv.index('--')+1]);start=time.perf_counter();doc=json.loads((root/'pattern-document.json').read_text());spec=json.loads((root/'pattern.json').read_text());p=doc['parts'][0]
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1
def mesh(name,vertices,faces,collection):
 m=bpy.data.meshes.new(name);m.from_pydata(vertices,[],faces);m.update();ob=bpy.data.objects.new(name,m);collection.objects.link(ob);return ob
def collection(name):
 c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
cut=collection('Flat cut panels - unqualified');sewn=collection('Assembled candidate - unqualified')
for i,(name,panel) in enumerate(spec['panels'].items()):
 v=[(a,b,0) for a,b in panel['flatVertices']];ob=mesh(name,v,panel['flatTriangles'],cut);ob.location.x=1.1*(i%2);ob.location.y=1.1*(i//2);ob['assembledVertexIds']=panel['meshVertexIds'];ob['units']='metres'
v=[tuple(p['positions'][i:i+3]) for i in range(0,len(p['positions']),3)];faces=[tuple(p['indices'][i:i+3]) for i in range(0,len(p['indices']),3)];assembled=mesh('Sewn tunic',[(x,-z,y) for x,y,z in v],faces,sewn);assembled.location.x=-1.0
for name,ids in spec['seams'].items():
 g=assembled.vertex_groups.new(name=name);g.add(ids,1.,'REPLACE')
mat=bpy.data.materials.new('Author wool');mat.diffuse_color=(*p['color'],1);assembled.data.materials.append(mat)
assembled['scope']='original geometric placement, not cloth simulation';bpy.context.view_layer.objects.active=assembled;assembled.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'external-pattern.blend'))
# Read actual Blender mesh local coordinates; keep exact indexed correspondence.
# This is a geometry edit roundtrip, not playback or production approval.
positions=[float(q) for vert in assembled.data.vertices for q in (vert.co.x,vert.co.z,-vert.co.y)];indices=[int(i) for poly in assembled.data.polygons for i in poly.vertices]
if indices!=p['indices'] or len(positions)!=len(p['positions']):raise RuntimeError('Blender changed source topology')
error=max(math.dist(positions[i:i+3],p['positions'][i:i+3])*1000 for i in range(0,len(positions),3))
if error>.01:raise RuntimeError('Blender geometry roundtrip drift')
p['positions']=positions;p['authoredSpec']['editor']='Blender independent editable mesh roundtrip'
(root/'blender-pattern-document.json').write_text(json.dumps(doc,separators=(',',':'),allow_nan=False))
(root/'blender-pattern-report.json').write_text(json.dumps({'vertices':len(v),'triangles':len(faces),'panels':len(spec['panels']),'maxGeometryRoundtripMm':error,'seconds':time.perf_counter()-start,'qualifiedFit':False},indent=2))
