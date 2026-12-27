"""Human Form II: immutable source, Form I regression, matched static comparisons."""
import sys,json,hashlib,struct
from pathlib import Path
import numpy as np,trimesh
from scipy.spatial.transform import Rotation as R
from PIL import Image,ImageDraw,ImageFont
from numba import njit
from sculpt import apply,fields
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/'authored-mesh'))
from collision import classify
source,out,recipe2,recipe1=map(Path,sys.argv[1:5]);out.mkdir(parents=True,exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest();b=(source/'makehuman-base.glb').read_bytes();r2=json.loads(recipe2.read_text());r1=json.loads(recipe1.read_text());assert sha(b)==r2['sourceSha256']==r1['sourceSha256']=='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd'
assert sha((source/'makehuman-base.json').read_bytes())=='11338d4659f010c5941ef5174e72ecc6bb41f79c67dc1016846bdc1e1193464b'
assert sha(recipe1.read_bytes())=='01c0d2f47c517a821f3d8e12cc3b4f32dec0ad504c4311ea6b06b4555b4144e6'
m=json.loads((source/'makehuman-base.json').read_text());p=m['parts'][0];ln=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+ln]);raw=b[28+ln:];prim=g['meshes'][0]['primitives'][0]
def acc(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]);k={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];return np.ndarray((a['count'],k),dtype=dt,buffer=raw,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*k),dt.itemsize)).copy()
V=acc(prim['attributes']['POSITION']).astype(float);F=acc(prim['indices']).astype(int).reshape(-1,3)
assert np.array_equal(V,np.array(p['positions']).reshape(-1,3).astype('float32')) and np.array_equal(F.ravel(),np.array(p['indices']))
Q1,rows1,g1=apply(V,r1['edits'],r1['protected']);Q1=Q1.astype('float32').astype(float)
Q2,rows2,g2=apply(V,r2['edits'],r2['protected']);Q2=Q2.astype('float32').astype(float)
replay=lambda ops,masks:apply(V,ops,masks)[0].astype('float32').astype(float)
assert np.array_equal(Q1,replay(r1['edits'],r1['protected'])) and np.array_equal(Q2,replay(r2['edits'],r2['protected']))
mask=g2==0;assert mask.any() and np.array_equal(V[mask],Q2[mask]) and np.array_equal(Q1[g1==0],V[g1==0])
alt=replay(r2['edits']+[r2['demonstration']],r2['protected'])
support=np.logical_or.reduce([rho<1 for _,rho,_,_ in fields(V,r2['demonstration'])])
assert np.array_equal(Q2[~support],alt[~support]) and np.any(alt!=Q2) and np.array_equal(Q2,replay(r2['edits'],r2['protected']))
for bad in [dict(r2['demonstration'],radii=[0,1,1]),dict(r2['demonstration'],delta=[float('nan'),0,0]),dict(r2['demonstration'],frame=[[1,1,0],[0,1,0],[0,0,1]])]:
 try:apply(V,[bad],[])
 except ValueError:pass
 else:raise AssertionError('invalid ellipsoid operation admitted')
for bad in [dict(r2['edits'][-1],radii=[0,1]),dict(r2['edits'][-1],points=[{'position':[0,0,float('nan')],'delta':[0,0,0]},{'position':[1,1,1],'delta':[0,0,0]}])]:
 try:apply(V,[bad],[])
 except ValueError:pass
 else:raise AssertionError('invalid landmark chain admitted')
bad_duplicate=dict(r2['edits'][-1],points=[dict(r2['edits'][-1]['points'][0]),dict(r2['edits'][-1]['points'][0]),*r2['edits'][-1]['points'][2:]])
try:apply(V,[bad_duplicate],[])
except ValueError:pass
else:raise AssertionError('degenerate landmark chain admitted')
probe=np.array([[.10,1.44,-.075],[-.10,1.44,-.075]])
probe_delta=apply(probe,[r2['edits'][-2]],[])[0]-probe
assert np.linalg.norm(probe_delta[0])>1e-5 and np.allclose(probe_delta[0]*[-1,1,1],probe_delta[1],atol=1e-8)
def normal(v):
 t=v[F];n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);s=np.zeros_like(v)
 for k in range(3):np.add.at(s,F[:,k],n)
 return s/np.linalg.norm(s,axis=1)[:,None]
N0=normal(V);N1=normal(Q1);N2=normal(Q2);NA=normal(alt)
def audit(name,v):
 mesh=trimesh.Trimesh(v,F,process=False);_,pairs=classify(v,F,len(v),len(F));e=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),axis=0);L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);n=normal(v);area=mesh.area_faces;np.savez_compressed(out/(name+'-raw.npz'),pairs=np.array(pairs,dtype=int).reshape(-1,2),edgeLengths=L,faceAreas=area);return dict(vertices=len(v),triangles=len(F),closed=bool(mesh.is_watertight),winding=bool(mesh.is_winding_consistent),components=int(mesh.body_count),volumeM3=float(mesh.volume),selfPairs=len(pairs),zeroAreas=int((area<=1e-12).sum()),zeroEdges=int((L<=1e-8).sum()),minArea=float(area.min()),minEdgeMm=float(L.min()*1000),normalError=float(np.max(abs(np.linalg.norm(n,axis=1)-1))))
reports={k:audit(k,v) for k,v in [('source',V),('human-form-i',Q1),('human-form-ii',Q2),('human-form-ii-local-edit',alt)]}
print('GEOMETRY',json.dumps(reports),flush=True)
def static_glb(v,n):
 chunks=[v.astype('<f4').tobytes(),n.astype('<f4').tobytes(),F.astype('<u4').tobytes()];offsets=np.cumsum([0]+[len(x) for x in chunks[:-1]]).tolist();views=[{'buffer':0,'byteOffset':i,'byteLength':len(q),'target':34963 if k==2 else 34962} for k,(i,q) in enumerate(zip(offsets,chunks))];access=[{'bufferView':0,'componentType':5126,'count':len(v),'type':'VEC3','min':v.min(0).tolist(),'max':v.max(0).tolist()},{'bufferView':1,'componentType':5126,'count':len(v),'type':'VEC3'},{'bufferView':2,'componentType':5125,'count':F.size,'type':'SCALAR','min':[int(F.min())],'max':[int(F.max())]}];d={'asset':{'version':'2.0','generator':'Forge static research derivative'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':'Artist-directed static anatomy'}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1},'indices':2,'material':0}]}],'materials':[{'pbrMetallicRoughness':{'baseColorFactor':[.48,.45,.41,1],'roughnessFactor':.83,'metallicFactor':0}}],'buffers':[{'byteLength':sum(map(len,chunks))}],'bufferViews':views,'accessors':access,'extras':{'sourceSha256':sha(b),'approval':'research-only static; no rig or animation qualification'}};j=json.dumps(d,separators=(',',':')).encode();j+=b' '*(-len(j)%4);bb=b''.join(chunks);return struct.pack('<III',0x46546c67,2,28+len(j)+len(bb))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(bb),0x004e4942)+bb
b0=static_glb(V,N0);b1=static_glb(Q1,N1);b2=static_glb(Q2,N2);assert sha(b1)=='977d8e24b1ae8697d7c865621b02d5296877b23b4f8101b38171f87b7de89bd6';assert b1==static_glb(replay(r1['edits'],r1['protected']),N1) and b2==static_glb(replay(r2['edits'],r2['protected']),N2)
(out/'source-static.glb').write_bytes(b0);(out/'form-i-static.glb').write_bytes(b1);(out/'authored-static.glb').write_bytes(b2);(out/'local-edit-static.glb').write_bytes(static_glb(alt,NA))
np.savez_compressed(out/'authored-editable.npz',sourcePositions=V,formI=Q1,formII=Q2,normals=N2,faces=F,protected=mask,localEdit=alt)
(out/'recipe.json').write_bytes(recipe2.read_bytes());(out/'form-i-recipe.json').write_bytes(recipe1.read_bytes())
p['positions']=Q2.ravel().tolist();p['normals']=N2.ravel().tolist();p['name']='Artist directed anatomy — Human Form II';m['spec']['actions']=[];m['spec']['recipe']='artist-directed-human-form-ii';m['approval']='research-only static; unchanged reference rig not qualified';m.pop('fitting',None);(out/'native-model.json').write_text(json.dumps(m,separators=(',',':')))
J=np.array([j['position'] for j in m['joints']]);jd=apply(J,r2['edits'],r2['protected'])[0]-J;jr=[{'name':j['name'],'fieldDisplacementMm':float(np.linalg.norm(d)*1000),'vectorMm':(d*1000).tolist()} for j,d in zip(m['joints'],jd)];jr.sort(key=lambda x:-x['fieldDisplacementMm'])
landmarks={k:{'source':x,'formI':apply(np.array([x]),r1['edits'],r1['protected'])[0][0].tolist(),'formII':apply(np.array([x]),r2['edits'],r2['protected'])[0][0].tolist()} for k,x in r2['landmarks'].items()}
def dimensions(v):
 def band(lo,hi,xlim):return v[(v[:,1]>=lo)&(v[:,1]<=hi)&(np.abs(v[:,0])<=xlim)]
 sh=band(1.39,1.45,.30);ch=band(1.29,1.36,.18);wa=band(1.10,1.18,.18);hip=band(.88,.98,.22);th=band(.68,.78,.24);ca=band(.33,.43,.25)
 return {'shoulderBreadthMm':float(2*np.quantile(np.abs(sh[:,0]),.98)*1000),'thoraxAnteriorExtentMm':float(np.quantile(ch[:,2],.98)*1000),'waistBreadthMm':float(2*np.quantile(np.abs(wa[:,0]),.98)*1000),'pelvisBreadthMm':float(2*np.quantile(np.abs(hip[:,0]),.98)*1000),'thighAnteriorExtentMm':float(np.quantile(th[:,2],.98)*1000),'calfPosteriorExtentMm':float(-np.quantile(ca[:,2],.02)*1000)}
dims={k:dimensions(v) for k,v in [('source',V),('formI',Q1),('formII',Q2)]}
d1=np.linalg.norm(Q1-V,axis=1);d2=np.linalg.norm(Q2-V,axis=1);di=np.linalg.norm(Q2-Q1,axis=1)
receipt={'sourceSha256':sha(b),'sourceTopologyUnchanged':True,'formIStaticSha256':sha(b1),'formIIStaticSha256':sha(b2),'formIIOperations':rows2,'formIIChangedVertices':int(np.any(Q2!=V,axis=1).sum()),'formIIProtectedVertices':int(mask.sum()),'formIIProtectedExact':bool(np.array_equal(V[mask],Q2[mask])),'formIIUnchangedVertices':int((~np.any(Q2!=V,axis=1)).sum()),'formIChangeMedianMm':float(np.median(d1[d1>1e-10])*1000),'formIIChangeMedianMm':float(np.median(d2[d2>1e-10])*1000),'formIIChangeOver5mm':int((d2>.005).sum()),'formIIChangeOver10mm':int((d2>.01).sum()),'formIToIIChangedVertices':int((di>1e-7).sum()),'formIToIIChangeMedianMm':float(np.median(di[di>1e-7])*1000),'formIToIIChangeOver5mm':int((di>.005).sum()),'formIToIIChangeOver10mm':int((di>.01).sum()),'formIIMaxDisplacementMm':float(d2.max()*1000),'localEditChanged':int(np.any(Q2!=alt,axis=1).sum()),'localEditOutsideSupportChanged':0,'undoExact':True,'landmarkChainMirrorControl':'passed','deterministic':True,'dimensions':dims,'dimensionDeltaPercent':{k:{m:round((dims[k][m]/dims['source'][m]-1)*100,2) for m in dims[k]} for k in ['formI','formII']},'formIToIIProportionDeltaPercent':{m:round((dims['formII'][m]/dims['formI'][m]-1)*100,2) for m in dims['formII']},'sourceHeightM':float(V[:,1].max()-V[:,1].min()),'formIIHeightM':float(Q2[:,1].max()-Q2[:,1].min()),'heightChangeMm':float((Q2[:,1].max()-Q2[:,1].min()-(V[:,1].max()-V[:,1].min()))*1000),'targetProportions':r2['proportions'],'reports':reports,'landmarks':landmarks,'rigReferenceFieldDisplacements':jr,'rigQualified':False,'uv':'source JSON has no authored UV; static export has no UV; no skin maps','gate':all(x['closed'] and x['winding'] and x['components']==1 and not x['selfPairs'] and not x['zeroAreas'] and not x['zeroEdges'] and x['normalError']<1e-6 for x in reports.values()),'scope':'static rest shape; strict existing classifier excludes shared-vertex/coplanar/touch-only; not animated strain or rig qualification'}
(out/'receipt.json').write_text(json.dumps(receipt,indent=2));print('RECEIPT',json.dumps({k:receipt[k] for k in ['formIIChangedVertices','formIIChangeMedianMm','formIIChangeOver5mm','formIIChangeOver10mm','formIToIIChangedVertices','formIToIIChangeMedianMm','formIIMaxDisplacementMm','dimensionDeltaPercent','gate']}),flush=True)
@njit(cache=True)
def raster(v,f,n,N,silhouette=False):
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
     z[y,x]=d
     if silhouette:im[y,x,0]=0;im[y,x,1]=0;im[y,x,2]=0
     else:
      nn=u*n[f[i,0]]+w*n[f[i,1]]+t*n[f[i,2]];nn/=max(1e-12,np.sqrt((nn*nn).sum()));s=.34+.58*max(0.,nn[0]*(-.4)+nn[1]*.6+nn[2]*.69)+.08*max(0.,nn[0]*.7+nn[2]*.7);im[y,x,0]=min(255,212*s);im[y,x,1]=min(255,207*s);im[y,x,2]=min(255,199*s)
 return im
def render(v,n,angle,size,center,span,pitch=0,sil=False):
 rot=R.from_euler('xy',[pitch,angle]);q=rot.apply(v-np.array(center));nn=rot.apply(n);q[:,0]=q[:,0]*size/span+size/2;q[:,1]=size/2-q[:,1]*size/span;return Image.fromarray(raster(q,F,nn,size,sil))
def sheet(path,rows,size):
 im=Image.new('RGB',(size*max(len(x[1]) for x in rows),len(rows)*(size+32)),(245,243,237));d=ImageDraw.Draw(im);font=ImageFont.load_default(size=18)
 for i,(label,imgs) in enumerate(rows):
  d.text((10,i*(size+32)+5),label,font=font,fill=(30,30,30))
  for k,img in enumerate(imgs):im.paste(img,(k*size,i*(size+32)+32))
 im.save(out/path)
angles=[0,np.pi/2,np.pi,.62];variants=[('Original MakeHuman',V,N0),('Human Form I',Q1,N1),('Human Form II',Q2,N2)]
sheet('four-views.png',[(name,[render(v,n,a,768,(0,.874,.1),1.90) for a in angles]) for name,v,n in variants],768)
for label,center,span,ang in [('face',(0,1.644,.08),.29,[0,.62,np.pi/2]),('shoulders-neck-back',(0,1.415,.02),.62,[0,.62,np.pi]),('hands',(.50,1.04,.25),.29,[0,.62,np.pi/2]),('pelvis-legs',(0,.57,.02),1.12,[0,.62,np.pi])]:sheet(label+'.png',[(name,[render(v,n,a,768,center,span) for a in ang]) for name,v,n in variants],768)
sheet('silhouettes.png',[(name,[render(v,n,a,768,(0,.874,.1),1.90,sil=True) for a in [0,np.pi/2,np.pi]]) for name,v,n in variants],768)
sizes=[24,32,64,80,128,256,512];im=Image.new('RGB',(sum(sizes)+8*len(sizes),3*540),(245,243,237));d=ImageDraw.Draw(im);font=ImageFont.load_default(size=18)
for row,(name,v,n) in enumerate(variants):
 d.text((0,row*540),name,font=font,fill=(20,20,20));x=0
 for s in sizes:
  d.text((x+3,row*540+18),str(s),fill=(20,20,20));im.paste(render(v,n,.62,s,(0,.874,.1),1.9),(x,row*540+36));x+=s+8
im.save(out/'game-scale.png');print('RENDERED',flush=True)
