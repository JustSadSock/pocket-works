"""One source checkpoint, not a fitter or retargeter. Preserve exact selected bytes."""
import sys,json,hashlib,zipfile,re,struct
from pathlib import Path,PurePosixPath
import numpy as np,trimesh
from PIL import Image,ImageDraw,ImageFont
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parent/'authored-mesh'))
from audit import glb_data,render
from collision import classify
archive,source,out=map(Path,sys.argv[1:4]);url=sys.argv[4];out.mkdir(parents=True,exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
source_glb=source/'makehuman-base.glb'
assert sha(source_glb.read_bytes())=='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd'
m=json.loads((source/'makehuman-base.json').read_text())
name='donitz_monk_robe';selected={};pack_metadata=[]
with zipfile.ZipFile(archive) as z:
 for info in z.infolist():
  p=PurePosixPath(info.filename)
  if p.is_absolute() or '..' in p.parts or '\\' in info.filename:raise ValueError('unsafe archive path')
  if info.is_dir():continue
  if name not in [s.lower() for s in p.parts[:-1]]:
   if p.suffix.lower()=='.json' and ('pack' in p.name.lower() or 'license' in p.name.lower()) and info.file_size<2_000_000:
    pack_metadata.append({'path':str(p),'sha256':sha(z.read(info))})
   continue
  if info.file_size>50_000_000:raise ValueError('unexpected file size')
  if p.name in selected:raise ValueError('ambiguous source basename '+p.name)
  selected[p.name]=(str(p),z.read(info))
assert selected,'selected asset absent'
def one(suffix):
 found=[k for k in selected if k.lower().endswith(suffix)]
 if len(found)!=1:raise ValueError('expected one '+suffix+' '+str(found))
 return found[0]
obj=one('.obj');mhclo=one('.mhclo');mat=one('.mhmat')
def lines(k):return selected[k][1].decode('utf-8-sig').splitlines()
def meta(k):
 out={}
 for line in lines(k):
  q=line.strip().lstrip('#').strip()
  p=re.split(r'[:\s]+',q,maxsplit=1)
  if len(p)==2 and p[0].lower() in ('license','author','basemesh','obj_file','material','vertexboneweights_file','name','uuid','diffusetexture','normalmaptexture','roughness','metallic','diffusecolor','normalmapintensity'):
   out.setdefault(p[0].lower(),[]).append(p[1].strip())
 return out
def explicit_cc0(values):return bool(values) and all(re.fullmatch(r'CC0(?:[- ]1\.0(?: Universal)?)?',x,re.I) for x in values)
cm,mm,om=meta(mhclo),meta(mat),meta(obj)
def conflict(k):
 if not k.lower().endswith(('.obj','.mhclo','.mhmat','.mhw','.txt','.md','.mtl','.json')):return []
 raw=selected[k][1].decode('utf-8',errors='replace')
 return [x.strip() for x in raw.splitlines() if re.search(r'(?:\blicen[cs]e\b|copyright|\bSPDX\b)',x,re.I) and re.search(r'AGPL|\bGPL\b|CC[- ]BY|non.?commercial|all rights reserved|proprietary',x,re.I)][:50]
refs=[(x,y) for x in ('diffusetexture','normalmaptexture') for y in mm.get(x,[])]
def reference(k):return k in selected and PurePosixPath(k).name==k
license_ok=explicit_cc0(cm.get('license',[])) and explicit_cc0(mm.get('license',[])) and (not om.get('license') or explicit_cc0(om['license'])) and cm.get('obj_file')==[obj] and cm.get('material')==[mat] and all(reference(x) for _,x in refs) and not any(conflict(k) for k in selected)
files=[]
for k,(path,b) in selected.items():
 explicit=meta(k).get('license',[]) if k.lower().endswith(('.obj','.mhclo','.mhmat')) else []
 coverage='explicit-file-declaration' if explicit else ('author metadata explicitly references this file' if k==obj or k in [x for _,x in refs] else 'not independently established')
 files.append({'name':k,'archivePath':path,'sha256':sha(b),'bytes':len(b),'licenseDeclarations':explicit,'conflicts':conflict(k),'coverage':coverage})
 # Only copy exact relevant author-declared files; unknown/unrelated files inventoried, not redistributed.
 if license_ok and (k in [obj,mhclo,mat]+[x for _,x in refs] or k.lower().endswith('.thumb')):
  target=out/'original';target.mkdir(exist_ok=True);(target/k).write_bytes(b)
# No geometry adaptation. Read source OBJ exactly, no welding/retriangulation other than fan for diagnostic triangles.
v=[];f=[];uv=[];uvfaces=[]
for line in lines(obj):
 x=line.split()
 if not x:continue
 if x[0]=='v':v.append([float(y) for y in x[1:4]])
 if x[0]=='vt':uv.append([float(y) for y in x[1:3]])
 if x[0]=='f':
  ids=[];tex=[]
  for token in x[1:]:
   t=token.split('/');a=int(t[0]);ids.append(a-1 if a>0 else len(v)+a)
   a=int(t[1]) if len(t)>1 and t[1] else 0;tex.append(a-1 if a>0 else len(uv)+a if a<0 else -1)
  for j in range(1,len(ids)-1):f.append([ids[0],ids[j],ids[j+1]]);uvfaces.append([tex[0],tex[j],tex[j+1]])
v=np.array(v,float);f=np.array(f,int);uv=np.array(uv,float)
assert v.ndim==2 and v.shape[1]==3 and np.isfinite(v).all() and f.ndim==2 and f.shape[1]==3 and f.min()>=0 and f.max()<len(v)
mesh=trimesh.Trimesh(v,f,process=False);e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0)
length=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)
_,pairs=classify(v,f,len(v),len(f))
np.savez_compressed(out/'source-raw-geometry.npz',pairs=np.array(pairs,dtype=int).reshape(-1,2),edges=e,edgeLengthsSourceUnits=length)
# MHCLO binds to base vertices, not an exact skeleton. Inventory mapping without evaluating or assigning weights.
mapping=[];inverts=False
for line in lines(mhclo):
 x=line.split()
 if not x or x[0].startswith('#'):continue
 if x[0]=='verts':inverts=True;continue
 if inverts:
  if not re.fullmatch(r'-?\d+',x[0]):inverts=False;continue
  if len(x)==1:mapping.append([int(x[0])])
  elif len(x)>=9 and all(re.fullmatch(r'-?\d+',y) for y in x[:3]):mapping.append([int(y) for y in x[:3]])
  else:inverts=False
fitting=np.array(m['fitting']['positions']);fitting=fitting.reshape(-1,3)
mapping_valid=len(mapping)==len(v) and all(0<=i<len(fitting) for a in mapping for i in a)
rigfiles=[k for k in selected if k.lower().endswith(('.mhskel','.mhw','.glb','.gltf','.fbx','.blend'))]
receipt={'candidate':name,'author':'Donitz','catalog':'https://static.makehumancommunity.org/assets/assetpacks/suits02.html','sourceUrl':url,'archiveSha256':sha(archive.read_bytes()),'files':files,'packMetadataInventory':pack_metadata,'mhclo':cm,'mhmat':mm,'licenseGate':license_ok,'geometry':{'vertices':len(v),'triangles':len(f),'uvVertices':len(uv),'uvFacesComplete':all(min(x)>=0 and max(x)<len(uv) for x in uvfaces),'sourceBounds':mesh.bounds.tolist(),'components':int(mesh.body_count),'closed':bool(mesh.is_watertight),'consistentWinding':bool(mesh.is_winding_consistent),'zeroAreaTriangles':int((mesh.area_faces<=1e-12).sum()),'strictSelfPairs':len(pairs),'zeroEdges':int((length<=1e-8).sum())},'compatibility':{'targetJoints':len(m['joints']),'baseMeshDeclaration':cm.get('basemesh',[]),'fittingVertices':len(fitting),'mappingRows':len(mapping),'mappingIndicesInRangeAndCountMatch':mapping_valid,'potentialRigFiles':rigfiles,'exactJointHierarchy':None,'exactBindTransforms':None,'unitsAndOrientationVerified':False,'exactRigGate':False,'reason':'OBJ and MHCLO mapping are not a documented exact-rig joint hierarchy, bind matrices and normalized garment weights. No fitting or weight derivation executed.'},'integrationGate':False,'artisticAcceptance':False,'scope':'source-only inspection, no garment modification, no fit or motion qualification'}
(out/'source-receipt.json').write_text(json.dumps(receipt,indent=2));print(json.dumps(receipt,indent=2),flush=True)
# Diagnostic camera normalization only. No conversion to Forge coordinates or fit claim.
if not license_ok:
 print('License unresolved: original source not redistributed or adapted.');sys.exit(0)
center=(v.max(0)+v.min(0))/2;extent=max(v.max(0)-v.min(0));assert extent>0
q=(v-center)/extent;data=([('original source OBJ',q,f,None,None,np.full_like(q,.48),0)],lambda *_:(None,None,np.zeros((1,3)),{0:np.eye(4)}))
angles=[0,np.pi/2,np.pi,.62];font=ImageFont.load_default(size=20);N=640;im=Image.new('RGB',(N*4,N+36),(245,243,237));draw=ImageDraw.Draw(im);draw.text((12,7),'Unmodified original OBJ | front / side / back / three-quarter | neutral geometry',font=font,fill=(20,20,20))
for i,a in enumerate(angles):im.paste(render(data,'rest',0,a,N=N,height=1.15,center=(0,0,0)),(i*N,36))
im.save(out/'original-neutral.png')
# Original mesh is preserved; no body overlay without verified source frame, shape and fit.
