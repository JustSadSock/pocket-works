"""Independent decode of actual rigid node transforms from experimental GLB. Reports all 70 discrete states."""
from pose_tailor import *
from rigid_surface import triangle_frame
from collections import defaultdict
full=json.loads(Path(sys.argv[6]).read_text());spec={p['name']:p for p in full['parts']};new=Path(sys.argv[7]).read_bytes();ln=struct.unpack_from('<I',new,12)[0];g=json.loads(new[20:20+ln]);binary=new[28+ln:];assert len(new)==struct.unpack_from('<I',new,8)[0] and binary[:len(raw)]==raw and g['skins']==doc['skins'] and g['nodes'][:len(doc['nodes'])]==doc['nodes'];assert all(a['channels']==b['channels'][:len(a['channels'])] and a['samplers']==b['samplers'][:len(a['samplers'])] for a,b in zip(doc['animations'],g['animations']))
def read(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];width={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];assert a['componentType']==5126;return np.frombuffer(binary,dtype='<f4',count=a['count']*width,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width).astype(float)
parts={}
for m in doc['meshes']:
 for p in m['primitives']:
  a=p['attributes'];parts[p['extras']['part']]={'v':acc(a['POSITION']).astype(float),'f':acc(p['indices']).reshape(-1,3).astype(np.int64),'j':np.c_[acc(a['JOINTS_0']),acc(a['JOINTS_1'])],'w':np.c_[acc(a['WEIGHTS_0']),acc(a['WEIGHTS_1'])].astype(float)}
groups=g['extras']['rigidSurfaceStudy']['groups'];owner={name:group for group in groups for name in group['parts']};clips_new={}
for a in g['animations']:
 clips_new[a['name']]={}
 for group in groups:
  node=group['node'];assert 'skin' not in g['nodes'][node] and node in g['scenes'][g['scene']]['nodes'];assert {p['extras']['part'] for p in g['meshes'][g['nodes'][node]['mesh']]['primitives']}==set(group['parts']);assert all(not any(k.startswith(('JOINTS_','WEIGHTS_')) for k in p['attributes']) for p in g['meshes'][g['nodes'][node]['mesh']]['primitives']);c={x['target']['path']:a['samplers'][x['sampler']] for x in a['channels'] if x['target']['node']==node};assert set(c)=={'rotation','translation'};rt=read(c['rotation']['input']).ravel();tt=read(c['translation']['input']).ravel();assert np.array_equal(rt,tt);q=read(c['rotation']['output']);tr=read(c['translation']['output']);clips_new[a['name']][node]=(rt,Slerp(rt,R.from_quat(q)),tr)
phases=[('rest',0)]+[('idle',i/8) for i in range(9)]+[('walk',i/48) for i in range(49)]+[('walk',(6*i+.5)/48) for i in range(8)]+[('walk',.26),('walk',.29),('walk',.77)];rows=[];summary={}
layer=[p['name'] for p in full['parts'] if p.get('layer',0)>0];F_all=[];voff=0;face_owner=[];local_ids=[]
for name in layer:
 p=parts[name];F_all.append(p['f']+voff);voff+=len(p['v']);face_owner.extend([name]*len(p['f']));local_ids.extend(range(len(p['f'])))
F_all=np.concatenate(F_all);cut=len(F_all);f_all=np.r_[F_all,BF+voff];face_owner.extend(['source anatomy']*len(BF));local_ids.extend(range(len(BF)))
for action,phase in phases:
 r,t,_,_=transforms(action,phase);posed={name:skin(p['v'],p['j'],p['w'],r,t) for name,p in parts.items()};group_rt={}
 for group in groups:
  node=group['node'];rr=np.eye(3);tr=np.zeros(3)
  if action!='rest':ts,slerp,tv=clips_new[action][node];x=float(ts[-1])*phase;rr=slerp([x])[0].as_matrix();tr=np.array([np.interp(x,ts,tv[:,k]) for k in range(3)])
  for name in group['parts']:posed[name]=parts[name]['v']@rr.T+tr
  group_rt[group['group']]=(rr,tr)
 bb=skin(B,bj,bw,r,t);ar=[]
 for name,p in spec.items():
  s0=p.get('authoredSpec',{});b=s0.get('fixedBindings');host=s0.get('fixedHost')
  if b is None:continue
  v=parts[name]['v'];hv=parts[host]['v'];hf=parts[host]['f'];pi=np.array([a['vertex'] for a in b]);hi=np.array([a['vertices'] for a in b]);bw0=np.array([a['bary'] for a in b]);face=np.array([a['face'] for a in b]);assert np.array_equal(hi,hf[face]);ref=np.einsum('nij,ni->nj',hv[hi],bw0);rest=np.linalg.norm(v[pi]-ref,axis=1);d=posed[name];h=posed[host];gap=np.linalg.norm(d[pi]-np.einsum('nij,ni->nj',h[hi],bw0),axis=1);kind=s0['fixedZoneKind'];rigid=0.;support_error=0.;angle=0.
  if name in owner:
   rr,tr=group_rt[owner[name]['group']];rigid=float(np.max(abs(np.linalg.norm(d-d[0],axis=1)-np.linalg.norm(v-v[0],axis=1)))*1000);support_error=float(np.linalg.norm(ref@rr.T+tr-np.einsum('nij,ni->nj',h[hi],bw0),axis=1).max()*1000)
   for ids in hi:
    a=triangle_frame(hv[ids]);b=triangle_frame(h[ids]);angle=max(angle,float(np.rad2deg(R.from_matrix(rr.T@b@a.T).magnitude())))
  row={'part':name,'host':host,'kind':kind,'maxGapMm':float(gap.max()*1000),'maxDeltaMm':float(abs(gap-rest).max()*1000),'rigidErrorMm':rigid,'supportPointErrorMm':support_error,'maxTriangleFrameAngleDegrees':angle};ar.append(row);z=summary.setdefault(name,{k:row[k] for k in ['part','host','kind']}|{k:0. for k in row if k not in ['part','host','kind']})
  for k in row:
   if k not in ['part','host','kind']:z[k]=max(z[k],row[k])
 _,pairs=classify(np.r_[np.concatenate([posed[name] for name in layer]),bb],f_all,voff,cut);pg=defaultdict(list)
 for a,b in pairs:pg[(face_owner[a],face_owner[b])].append([local_ids[a],local_ids[b]])
 row={'action':action,'phase':phase,'attachments':ar,'self':sum(len(v) for (a,b),v in pg.items() if a==b),'body':sum(len(v) for (a,b),v in pg.items() if b=='source anatomy'),'layer':sum(len(v) for (a,b),v in pg.items() if a!=b and b!='source anatomy'),'rawPairs':[{'a':a,'b':b,'pairs':v} for (a,b),v in sorted(pg.items())]};rows.append(row);print(action,round(phase,4),row['self'],row['body'],row['layer'],flush=True)
for a in summary.values():a['distanceAndSizeGate']=a['maxGapMm']<=18 and a['maxDeltaMm']<=6 and a['rigidErrorMm']<=.1
report={'states':len(rows),'scope':'actual standard glTF rigid root nodes, exact unchanged source skin and motion, 70 discrete states; no runtime qualification','attachments':summary,'maxCrossings':{k:max(x[k] for x in rows) for k in ['self','body','layer']},'rows':rows,'productionAdmission':False};(out/'rigid-binary-audit.json').write_text(json.dumps(report,separators=(',',':'),allow_nan=False));print(json.dumps({k:v for k,v in report.items() if k!='rows'},indent=2),flush=True)
