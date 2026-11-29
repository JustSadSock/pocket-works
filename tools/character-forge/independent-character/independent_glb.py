"""Research-only acceptance of self-contained glTF 2 GLB, preserving original bytes.
Supported subset: embedded buffers/images, dense accessors, triangle meshes, ordinary
TRS/matrix nodes, linear/step/cubic animation, skin and morph channels. No Core rig mapping.
Not a replacement for Khronos validation or runtime/production qualification.
"""
import json, struct, hashlib, sys, os, time
from pathlib import Path
import numpy as np

DT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}
WIDTH={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def need(ok,msg):
 if not ok:raise ValueError(msg)
def idx(a,i,label):
 need(type(i) is int and 0<=i<len(a), 'Invalid '+label);return a[i]
def finite(a,n,label):
 need(isinstance(a,list) and len(a)==n and all(type(x) in (int,float) and np.isfinite(x) for x in a),'Invalid '+label)

def inspect(blob):
 need(len(blob)>=28 and len(blob)<=256*1024*1024,'Transport safety size limit (not profile)')
 need(struct.unpack_from('<III',blob)==(0x46546c67,2,len(blob)),'Invalid GLB header')
 n,kind=struct.unpack_from('<II',blob,12);need(kind==0x4e4f534a and n%4==0 and 20+n+8<=len(blob),'Invalid JSON chunk')
 def unique(pairs):
  d={}
  for k,v in pairs:need(k not in d,'Duplicate JSON key '+k);d[k]=v
  return d
 g=json.loads(blob[20:20+n],object_pairs_hook=unique,parse_constant=lambda x: (_ for _ in ()).throw(ValueError('Nonfinite JSON')))
 size,kind=struct.unpack_from('<II',blob,20+n);b=blob[28+n:];need(kind==0x004e4942 and size==len(b) and size%4==0,'Invalid BIN chunk')
 need(g.get('asset',{}).get('version')=='2.0','Unsupported glTF version')
 need(not g.get('extensionsRequired'),'Required extensions outside verified subset')
 buffers=g.get('buffers',[]);need(len(buffers)==1 and 'uri' not in buffers[0] and 0<=size-buffers[0]['byteLength']<=3,'External or malformed buffer')
 limit=buffers[0]['byteLength'];views=g.get('bufferViews',[]);accs=g.get('accessors',[]);cache={}
 for v in views:
  o=v.get('byteOffset',0);l=v['byteLength'];need(v['buffer']==0 and type(o) is int and type(l) is int and o>=0 and l>0 and o+l<=limit,'Invalid bufferView range')
 def access(i):
  if i in cache:return cache[i]
  a=idx(accs,i,'accessor');need('sparse' not in a and 'bufferView' in a,'Sparse/implicit accessor unsupported')
  v=idx(views,a['bufferView'],'accessor view');need(a['componentType'] in DT and a['type'] in WIDTH,'Unsupported accessor type')
  dt=np.dtype(DT[a['componentType']]);w=WIDTH[a['type']];n=a['count'];off=a.get('byteOffset',0);stride=v.get('byteStride',w*dt.itemsize);need(type(n) is int and 0<n<=5_000_000 and type(off) is int and off>=0 and stride>=w*dt.itemsize and stride%dt.itemsize==0 and (v.get('byteOffset',0)+off)%dt.itemsize==0 and off+(n-1)*stride+w*dt.itemsize<=v['byteLength'],'Accessor range/alignment')
  q=np.ndarray((n,w),dtype=dt,buffer=b,offset=v.get('byteOffset',0)+off,strides=(stride,dt.itemsize))
  if a.get('normalized'):
   need(dt.kind in 'iu' and dt.itemsize<=2,'Invalid normalization');q=np.maximum(q.astype(float)/np.iinfo(dt).max,-1)
  need(np.isfinite(q).all(),'Nonfinite accessor');cache[i]=q;return q
 for i in range(len(accs)):access(i)
 nodes=g.get('nodes',[]);meshes=g.get('meshes',[]);skins=g.get('skins',[]);mats=g.get('materials',[]);images=g.get('images',[]);textures=g.get('textures',[]);parents={}
 for i,node in enumerate(nodes):
  need('matrix' not in node or not any(k in node for k in ['translation','rotation','scale']),'Mixed matrix/TRS')
  for k,n in [('matrix',16),('translation',3),('rotation',4),('scale',3)]:
   if k in node:finite(node[k],n,k)
  if 'rotation' in node:need(abs(np.linalg.norm(node['rotation'])-1)<1e-4,'Unnormalized quaternion')
  if 'matrix' in node:need(abs(np.linalg.det(np.array(node['matrix']).reshape(4,4)))>1e-12,'Singular matrix')
  if 'scale' in node:need(min(abs(x) for x in node['scale'])>1e-10,'Singular scale')
  for ch in node.get('children',[]):idx(nodes,ch,'child');need(ch not in parents,'Multiple node parents');parents[ch]=i
  if 'mesh' in node:idx(meshes,node['mesh'],'mesh')
  if 'skin' in node:idx(skins,node['skin'],'skin');need('mesh' in node,'Skin without mesh')
 for i in range(len(nodes)):
  seen={i};j=i
  while j in parents:
   j=parents[j];need(j not in seen,'Node cycle');seen.add(j)
 scenes=g.get('scenes',[]);need(bool(scenes),'No scene');scene=idx(scenes,g.get('scene',0),'scene');reach=set();todo=list(scene.get('nodes',[]));need(len(set(todo))==len(todo),'Repeated scene root')
 for j in todo:idx(nodes,j,'scene root');need(j not in parents,'Nonroot scene root')
 while todo:
  j=todo.pop();need(j not in reach,'Repeated scene node');reach.add(j);todo.extend(nodes[j].get('children',[]))
 for im in images:need('uri' not in im and im.get('mimeType') in ['image/png','image/jpeg'],'Image must be embedded PNG/JPEG');idx(views,im.get('bufferView'),'image view')
 for tx in textures:
  idx(images,tx.get('source'),'texture source')
  if 'sampler' in tx:idx(g.get('samplers',[]),tx['sampler'],'texture sampler')
 for m in mats:
  for obj in [m,m.get('pbrMetallicRoughness',{})]:
   for k,v in obj.items():
    if k.endswith('Texture'):idx(textures,v.get('index'),'material texture')
 for s in skins:
  joints=s['joints'];need(len(joints)>0 and len(set(joints))==len(joints),'Invalid skin joint list')
  for j in joints:idx(nodes,j,'joint')
  if 'skeleton' in s:idx(nodes,s['skeleton'],'skeleton root')
  if 'inverseBindMatrices' in s:
   a=idx(accs,s['inverseBindMatrices'],'inverse binds');q=access(s['inverseBindMatrices']);need(a['type']=='MAT4' and a['componentType']==5126 and len(q)==len(joints) and np.all(abs(np.linalg.det(q.reshape(-1,4,4)))>1e-12),'Invalid inverse binds')
 tri=0;instances=0;targets={};joints=set();rigid=[];skinned=[];maxInfluences=0;vertexCount=0
 for i in sorted(reach):
  node=nodes[i]
  if 'mesh' not in node:continue
  mesh=meshes[node['mesh']];s=skins[node['skin']] if 'skin' in node else None;instances+=1;counts=set()
  if s:
   need(set(s['joints'])<=reach,'Unreachable skin joint');joints.update(s['joints']);skinned.append(i)
  else:rigid.append(i)
  for p in mesh['primitives']:
   need(p.get('mode',4)==4,'Nontriangle primitive unsupported');a=p['attributes'];pos=access(a['POSITION']);n=len(pos);need(pos.shape[1]==3 and accs[a['POSITION']]['componentType']==5126,'Invalid position accessor');vertexCount+=n
   for k,v in a.items():need(len(access(v))==n,'Vertex attribute count mismatch '+k)
   if 'indices' in p:
    z=access(p['indices']);need(z.shape[1]==1 and z.dtype.kind=='u' and z.max()<n and len(z)%3==0,'Invalid index range');tri+=len(z)//3
   else:need(n%3==0,'Nonindexed triangle count');tri+=n//3
   if 'material' in p:idx(mats,p['material'],'primitive material')
   t=p.get('targets',[]);counts.add(len(t))
   for target in t:
    for k,v in target.items():need(k in ['POSITION','NORMAL','TANGENT'] and access(v).shape==(n,3),'Invalid morph target')
   if s:
    sets=sorted(k[7:] for k in a if k.startswith('JOINTS_'));need(sets==[str(k) for k in range(len(sets))] and bool(sets) and set(sets)=={k[8:] for k in a if k.startswith('WEIGHTS_')},'Unpaired skin channels');ws=[];js=[]
    for k in sets:
     j=access(a['JOINTS_'+k]);w=access(a['WEIGHTS_'+k]);need(j.shape==w.shape==(n,4) and j.dtype.kind=='u' and j.max()<len(s['joints']) and w.min()>=0 and w.max()<=1,'Invalid skin values');js.append(j);ws.append(w)
    w=np.concatenate(ws,1);j=np.concatenate(js,1);need(np.max(abs(w.sum(1)-1))<=.002,'Unnormalized skin');maxInfluences=max(maxInfluences,int((w>0).sum(1).max()))
    for j0,w0 in zip(j,w):need(len(set(j0[w0>0]))==sum(w0>0),'Duplicate positive joint')
  need(len(counts)==1,'Inconsistent morph count');targets[i]=counts.pop()
  for q in [mesh,node]:
   if 'weights' in q:finite(q['weights'],targets[i],'morph weights')
 need(skinned,'No reachable skinned character')
 clips=[]
 for ai,a in enumerate(g.get('animations',[])):
  used=set();duration=0;paths={}
  for c in a['channels']:
   target=c['target'];i=target['node'];node=idx(nodes,i,'animation node');path=target['path'];need(i in reach and (i,path) not in used and path in ['translation','rotation','scale','weights'],'Invalid animation channel');used.add((i,path));need('matrix' not in node or path=='weights','Animated matrix node');s=idx(a['samplers'],c['sampler'],'animation sampler');x=access(s['input']);y=access(s['output']);method=s.get('interpolation','LINEAR');need(method in ['STEP','LINEAR','CUBICSPLINE'] and x.shape[1]==1 and x.dtype.kind=='f' and x[0,0]>=0 and np.all(np.diff(x[:,0])>0),'Invalid animation times');mult=3 if method=='CUBICSPLINE' else 1;width=targets.get(i,0) if path=='weights' else 4 if path=='rotation' else 3
   need(width>0 and y.dtype.kind=='f' and (y.shape==(len(x)*mult*width,1) if path=='weights' else y.shape==(len(x)*mult,width)),'Invalid animation output')
   if path=='rotation':need(np.max(abs(np.linalg.norm(y[1::3] if mult==3 else y,axis=1)-1))<1e-4,'Invalid animation quaternion')
   duration=max(duration,float(x[-1,0]));paths[path]=paths.get(path,0)+1
  clips.append({'index':ai,'name':a.get('name',''),'durationSeconds':duration,'channels':paths})
 return {'sha256':hashlib.sha256(blob).hexdigest(),'bytes':len(blob),'triangles':tri,'verticesInstanced':vertexCount,'meshInstances':instances,'nodes':len(reach),'jointCount':len(joints),'skinCount':len(skins),'skinnedNodes':skinned,'rigidNodes':rigid,'maxInfluences':maxInfluences,'morphTargetsByNode':targets,'materials':len(mats),'images':len(images),'clips':clips,'scope':'structural subset only; original bytes retained; no runtime, fidelity or production admission'}

def historical_profile(r,clip_roles):
 names={c['name'] for c in r['clips']};checks={'triangles':r['triangles']<=35000,'joints':r['jointCount']<=192,'bytes':r['bytes']<=16000000,'idle':clip_roles.get('idle') in names,'walk':clip_roles.get('walk') in names,'distinctClipRoles':bool(clip_roles.get('idle') and clip_roles.get('walk') and clip_roles['idle']!=clip_roles['walk']),'influences':r['maxInfluences']<=8}
 return {'checks':checks,'inventoryGate':all(checks.values()),'productionAccepted':False,'unverified':['deformation','full anatomy and layer collisions','contact','runtime','art','Studio','Art Forge staging']}

def admit(source,dest,receipt,roles):
 start=time.perf_counter();blob=Path(source).read_bytes();r=inspect(blob);r['historicalProfile']=historical_profile(r,roles);dest=Path(dest);need(not dest.exists(),'Refuse overwrite');dest.parent.mkdir(parents=True,exist_ok=True)
 with dest.open('xb') as f:f.write(blob)
 need(dest.read_bytes()==blob,'Byte retention failed');r['byteIdentical']=True;r['seconds']=time.perf_counter()-start;Path(receipt).write_text(json.dumps(r,indent=2,allow_nan=False));return r
if __name__=='__main__':
 src,dst,report=sys.argv[1:4];roles=json.loads(sys.argv[4]) if len(sys.argv)>4 else {};print(json.dumps(admit(src,dst,report,roles),indent=2))
