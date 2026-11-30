"""Static study: immutable source, raw strict collision evidence, matched geometry views."""
import sys,json,hashlib,struct
from pathlib import Path
import numpy as np,trimesh
from scipy.spatial.transform import Rotation as R
from PIL import Image,ImageDraw,ImageFont
from numba import njit
from sculpt import apply,fields
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'authored-mesh'))
from collision import classify
source,out,recipe=map(Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True);sha=lambda b:hashlib.sha256(b).hexdigest();b=(source/'makehuman-base.glb').read_bytes();r=json.loads(recipe.read_text());assert sha(b)==r['sourceSha256'];m=json.loads((source/'makehuman-base.json').read_text());p=m['parts'][0];ln=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+ln]);raw=b[28+ln:];prim=g['meshes'][0]['primitives'][0]
def acc(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]);k={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];return np.ndarray((a['count'],k),dtype=dt,buffer=raw,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*k),dt.itemsize)).copy()
V=acc(prim['attributes']['POSITION']).astype(float);F=acc(prim['indices']).astype(int).reshape(-1,3);assert np.array_equal(V,np.array(p['positions']).reshape(-1,3).astype('float32')) and np.array_equal(F,np.array(p['indices']).reshape(-1,3));Q,rows,guard=apply(V,r['edits'],r['protected']);Q=Q.astype('float32').astype(float);replay=lambda ops:apply(V,ops,r['protected'])[0].astype('float32').astype(float);assert np.array_equal(Q,replay(r['edits']));mask=guard==0;assert mask.any() and np.array_equal(V[mask],Q[mask]);changed=np.any(Q!=V,axis=1)
alt=replay(r['edits']+[r['demonstration']]);support=np.logical_or.reduce([rho<1 for _,rho,_,_ in fields(V,r['demonstration'])]);assert np.array_equal(Q[~support],alt[~support]) and np.any(alt!=Q) and np.array_equal(Q,replay(r['edits']))
for bad in [dict(r['demonstration'],radii=[0,1,1]),dict(r['demonstration'],delta=[float('nan'),0,0]),dict(r['demonstration'],frame=[[1,1,0],[0,1,0],[0,0,1]])]:
 try:apply(V,[bad],[])
 except ValueError:pass
 else:raise AssertionError('bad operation admitted')
def normal(v):
 t=v[F];n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);s=np.zeros_like(v)
 for k in range(3):np.add.at(s,F[:,k],n)
 return s/np.linalg.norm(s,axis=1)[:,None]
N=normal(Q);NV=normal(V);NA=normal(alt)
def audit(name,v):
 mesh=trimesh.Trimesh(v,F,process=False);_,pairs=classify(v,F,len(v),len(F));e=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),axis=0);L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);n=normal(v);area=mesh.area_faces;np.savez_compressed(out/(name+'-raw.npz'),pairs=np.array(pairs,dtype=int).reshape(-1,2),edgeLengths=L,faceAreas=area);return dict(vertices=len(v),triangles=len(F),closed=bool(mesh.is_watertight),winding=bool(mesh.is_winding_consistent),components=int(mesh.body_count),volumeM3=float(mesh.volume),selfPairs=len(pairs),zeroAreas=int((area<=1e-12).sum()),zeroEdges=int((L<=1e-8).sum()),minArea=float(area.min()),minEdgeMm=float(L.min()*1000),normalError=float(np.max(abs(np.linalg.norm(n,axis=1)-1))))
reports={k:audit(k,v) for k,v in [('source',V),('authored',Q),('local-edit',alt)]};print(reports,flush=True)
def static_glb(v,n):
 chunks=[v.astype('<f4').tobytes(),n.astype('<f4').tobytes(),F.astype('<u4').tobytes()];offsets=np.cumsum([0]+[len(x) for x in chunks[:-1]]).tolist();views=[{'buffer':0,'byteOffset':i,'byteLength':len(q),'target':34963 if k==2 else 34962} for k,(i,q) in enumerate(zip(offsets,chunks))];access=[{'bufferView':0,'componentType':5126,'count':len(v),'type':'VEC3','min':v.min(0).tolist(),'max':v.max(0).tolist()},{'bufferView':1,'componentType':5126,'count':len(v),'type':'VEC3'},{'bufferView':2,'componentType':5125,'count':F.size,'type':'SCALAR','min':[int(F.min())],'max':[int(F.max())]}];d={'asset':{'version':'2.0','generator':'Forge static research derivative'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':'Artist-directed static anatomy'}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1},'indices':2,'material':0}]}],'materials':[{'pbrMetallicRoughness':{'baseColorFactor':[.48,.45,.41,1],'roughnessFactor':.83,'metallicFactor':0}}],'buffers':[{'byteLength':sum(map(len,chunks))}],'bufferViews':views,'accessors':access,'extras':{'sourceSha256':sha(b),'approval':'research-only static; no rig or animation qualification'}};j=json.dumps(d,separators=(',',':')).encode();j+=b' '*(-len(j)%4);bb=b''.join(chunks);return struct.pack('<III',0x46546c67,2,28+len(j)+len(bb))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(bb),0x004e4942)+bb
binary=static_glb(Q,N);assert binary==static_glb(replay(r['edits']),N);(out/'authored-static.glb').write_bytes(binary);(out/'source-static.glb').write_bytes(static_glb(V,NV));(out/'local-edit-static.glb').write_bytes(static_glb(alt,NA));np.savez_compressed(out/'authored-editable.npz',positions=Q,normals=N,faces=F,sourcePositions=V,protected=mask,localEdit=alt);(out/'recipe.json').write_bytes(recipe.read_bytes())
p['positions']=Q.ravel().tolist();p['normals']=N.ravel().tolist();p['name']='Artist directed anatomy';m['spec']['actions']=[];m['spec']['recipe']='artist-directed-human-form-study';m['approval']='research-only static; unchanged reference rig not qualified';m.pop('fitting',None);(out/'native-model.json').write_text(json.dumps(m,separators=(',',':')))
J=np.array([j['position'] for j in m['joints']]);delta=apply(J,r['edits'],r['protected'])[0]-J;jr=[{'name':j['name'],'fieldDisplacementMm':float(np.linalg.norm(d)*1000),'vectorMm':(d*1000).tolist()} for j,d in zip(m['joints'],delta)];jr.sort(key=lambda x:-x['fieldDisplacementMm']);landmarks={k:{'source':x,'authored':apply(np.array([x]),r['edits'],r['protected'])[0][0].tolist()} for k,x in r['landmarks'].items()};receipt={'sourceSha':sha(b),'sourceTopologyUnchanged':True,'authoredSha':sha(binary),'operations':rows,'changedVertices':int(changed.sum()),'protectedVertices':int(mask.sum()),'protectedExact':True,'unchangedVertices':int((~changed).sum()),'maxDisplacementMm':float(np.linalg.norm(Q-V,axis=1).max()*1000),'localEditChanged':int(np.any(Q!=alt,axis=1).sum()),'localEditOutsideSupportChanged':0,'undoExact':True,'deterministic':True,'reports':reports,'landmarks':landmarks,'rigReferenceFieldDisplacements':jr,'rigQualified':False,'uv':'source JSON has no authored UV; static export has no UV; no skin maps','gate':all(x['closed'] and x['winding'] and x['components']==1 and not x['selfPairs'] and not x['zeroAreas'] and not x['zeroEdges'] and x['normalError']<1e-6 for x in reports.values()),'scope':'static rest shape; strict existing classifier excludes shared-vertex/coplanar/touch-only; not animated strain or rig qualification'};(out/'receipt.json').write_text(json.dumps(receipt,indent=2));print({k:receipt[k] for k in ['changedVertices','protectedVertices','maxDisplacementMm','localEditChanged','gate']},flush=True)
@njit(cache=True)
def raster(v,f,n,N):
 z=np.full((N,N),-1e9);im=np.full((N,N,3),238,np.uint8)
 for i in range(len(f)):
  a,b,c=v[f[i]];den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
  if abs(den)<1e-10:continue
  for y in range(max(0,int(np.floor(min(a[1],b[1],c[1])))),min(N-1,int(np.ceil(max(a[1],b[1],c[1]))))+1):
   for x in range(max(0,int(np.floor(min(a[0],b[0],c[0])))),min(N-1,int(np.ceil(max(a[0],b[0],c[0]))))+1):
    u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den;w=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den;t=1-u-w
    if min(u,w,t)<0:continue
    d=u*a[2]+w*b[2]+t*c[2]
    if d>z[y,x]:
     z[y,x]=d;nn=u*n[f[i,0]]+w*n[f[i,1]]+t*n[f[i,2]];nn/=max(1e-12,np.sqrt((nn*nn).sum()));s=.34+.58*max(0.,nn[0]*(-.4)+nn[1]*.6+nn[2]*.69)+.08*max(0.,nn[0]*.7+nn[2]*.7);im[y,x,0]=min(255,212*s);im[y,x,1]=min(255,207*s);im[y,x,2]=min(255,199*s)
 return im
def render(v,n,angle,size,center,span,pitch=0):
 rot=R.from_euler('xy',[pitch,angle]);q=rot.apply(v-np.array(center));nn=rot.apply(n);q[:,0]=q[:,0]*size/span+size/2;q[:,1]=size/2-q[:,1]*size/span;return Image.fromarray(raster(q,F,nn,size))
def sheet(path,rows,size):
 im=Image.new('RGB',(size*max(len(x[1]) for x in rows),len(rows)*(size+32)),(245,243,237));d=ImageDraw.Draw(im);font=ImageFont.load_default(size=18)
 for i,(label,imgs) in enumerate(rows):
  d.text((10,i*(size+32)+5),label,font=font,fill=(30,30,30))
  for k,img in enumerate(imgs):im.paste(img,(k*size,i*(size+32)+32))
 im.save(out/path)
angles=[0,np.pi/2,np.pi,.62];variants=[('Original bind',V,NV),('Author form',Q,N)];sheet('four-views.png',[(name,[render(v,n,a,768,(0,.874,.1),1.90) for a in angles]) for name,v,n in variants],768)
for label,center,span,ang in [('face',(0,1.644,.08),.29,[0,.62,np.pi/2]),('shoulders',(0,1.415,.02),.62,[0,.62,np.pi]),('hands',(.50,1.04,.25),.29,[0,.62,np.pi/2]),('pelvis-legs',(0,.57,.02),1.12,[0,.62,np.pi])]:sheet(label+'.png',[(name,[render(v,n,a,768,center,span) for a in ang]) for name,v,n in variants],768)
sheet('local-edit.png',[(name,[render(v,n,a,512,(.03,1.67,.14),.135) for a in [0,.45]]) for name,v,n in [('Main',Q,N),('Local left brow',alt,NA),('Undo / exact main',Q,N)]],512)
sizes=[24,32,64,80,128,256,512];im=Image.new('RGB',(sum(sizes)+8*len(sizes),1100),(245,243,237));d=ImageDraw.Draw(im);x=0
for s in sizes:
 d.text((x+3,2),str(s),fill=(20,20,20));im.paste(render(V,NV,.62,s,(0,.874,.1),1.9),(x,24));im.paste(render(Q,N,.62,s,(0,.874,.1),1.9),(x,560));x+=s+8
im.save(out/'game-scale.png');print('done',flush=True)
