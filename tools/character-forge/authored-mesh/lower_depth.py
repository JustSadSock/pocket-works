"""Matched signed-distance diagnostics and generic decoding of actual rigid/skinned GLB parts."""
from pose_tailor import *
from time import perf_counter
import trimesh
assert trimesh.Trimesh(B,BF,process=False).is_watertight
def decode(path):
 blob=Path(path).read_bytes();njson=struct.unpack_from('<I',blob,12)[0];g=json.loads(blob[20:20+njson]);raw0=blob[28+njson:]
 assert struct.unpack_from('<III',blob)==(0x46546c67,2,len(blob))
 def rd(i):
  a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];width={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];assert v.get('byteStride',np.dtype(dtype).itemsize*width)==np.dtype(dtype).itemsize*width and not a.get('sparse');return np.frombuffer(raw0,dtype=dtype,count=a['count']*width,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width).astype(float)
 parts={};nodes={};channels={}
 for node,nd in enumerate(g['nodes']):
  if 'mesh' not in nd:continue
  for p in g['meshes'][nd['mesh']]['primitives']:
   a=p['attributes'];name=p['extras']['part'];assert name not in parts;v=rd(a['POSITION']);f=rd(p['indices']).astype(np.int64).reshape(-1,3);j=np.c_[rd(a['JOINTS_0']),rd(a['JOINTS_1'])].astype(np.int64) if 'JOINTS_0' in a else None;w=np.c_[rd(a['WEIGHTS_0']),rd(a['WEIGHTS_1'])] if j is not None else None;parts[name]=(v,f,j,w);nodes[name]=node
 for clip in g['animations']:
  for node in set(nodes.values()):
   if 'skin' in g['nodes'][node]:continue
   c={x['target']['path']:clip['samplers'][x['sampler']] for x in clip['channels'] if x['target']['node']==node};assert set(c)=={'rotation','translation'};ts=rd(c['rotation']['input']).ravel();channels[(clip['name'],node)]=(ts,Slerp(ts,R.from_quat(rd(c['rotation']['output']))),rd(c['translation']['output']))
 return parts,nodes,channels,g
def posed(data,name,action,phase):
 parts,nodes,ch,g=data;v,f,j,w=parts[name]
 if action=='rest':return v.copy()
 r,t,_,_=transforms(action,phase)
 if j is not None:return skin(v,j,w,r,t)
 ts,sl,tv=ch[(action,nodes[name])];x=float(ts[-1])*phase;return sl([x])[0].apply(v)+np.array([np.interp(x,ts,tv[:,k]) for k in range(3)])
def metric(data,name,spec,action,phase):
 v,f,_,_=data[0][name];d=posed(data,name,action,phase);r,t,_,_=transforms(action,phase);bb=skin(B,bj,bw,r,t);n=spec[name].get('outerVertexCount');outer=f[np.max(f,1)<n] if n else f;selection=np.unique(outer);samples=np.r_[d[selection],d[outer].mean(1)];sd,_,inside=sdf(bb,BF,samples,True);negative=(sd<0)&inside;area=np.linalg.norm(np.cross(d[outer[:,1]]-d[outer[:,0]],d[outer[:,2]]-d[outer[:,0]]),axis=1)/2;mask=negative[len(selection):];e=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1),axis=0);L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);valid=L>1e-6;ratio=np.linalg.norm(d[e[:,0]]-d[e[:,1]],axis=1)[valid]/L[valid];return {'maxDepthMm':float(-sd[negative].min(initial=0)*1000),'sampledAffectedAreaCm2':float(area[mask].sum()*1e4),'sampledAffectedAreaPercent':float(100*area[mask].sum()/area.sum()),'signDisagreement':int(np.sum((sd<0)!=inside)),'maxStretch':float(ratio.max()),'p95':float(np.sort(ratio)[int((len(ratio)-1)*.95)]),'collapsed':int((ratio<.1).sum()),'surfaceScope':'outer-only' if n else 'all shell faces incl. sole/lining; not outer-only'}
if __name__=='__main__':
 start=perf_counter();old=decode(sys.argv[6]);new=decode(sys.argv[7]);os={p['name']:p for p in json.loads(Path(sys.argv[8]).read_text())['parts']};ns={p['name']:p for p in json.loads(Path(sys.argv[9]).read_text())['parts']};rows=[]
 for action,phase in [('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]:
  for name in ['trousers L','trousers R','boot L','boot R','belt pouch']:
   a=metric(old,name,os,action,phase);b=metric(new,name,ns,action,phase);rows.append({'action':action,'phase':phase,'part':name,'old':a,'new':b});print(action,phase,name,a['maxDepthMm'],b['maxDepthMm'],a['sampledAffectedAreaCm2'],b['sampledAffectedAreaCm2'],flush=True)
 (out/'lower-depth.json').write_text(json.dumps({'scope':'matched seven phases; nearest triangle sign cross-checked ray parity, possible posed anatomy self-overlap; area centroid approximation; shoe uses all shell faces when no outer index','seconds':perf_counter()-start,'rows':rows},indent=2))
