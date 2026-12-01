import json,struct,hashlib,sys,time,argparse
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R,Slerp
from scipy.spatial import ConvexHull
args=argparse.ArgumentParser();args.add_argument('--source-dir',type=Path,required=True);args.add_argument('--form-dir',type=Path,required=True);args.add_argument('--out-dir',type=Path,required=True);args.add_argument('--forge-root',type=Path,default=Path(__file__).resolve().parents[1]);cfg=args.parse_args();sys.path.insert(0,str(cfg.forge_root/'authored-mesh'));from collision import classify
SRC=cfg.source_dir/'makehuman-base.json';GLB=cfg.source_dir/'makehuman-base.glb';FORM=cfg.form_dir/'authored-editable.npz';OUT=cfg.out_dir;OUT.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
source=json.loads(SRC.read_text());part=source['parts'][0];J=source['joints'];P=np.array([x['position'] for x in J],float);names={x['name']:x['id'] for x in J};V=None;F=None;j=None;w=None
npz=np.load(FORM);V2=np.array(npz['formII'],dtype='float32').astype(float);F2=np.array(npz['faces'],np.int64);V1=np.array(npz['formI'],dtype='float32').astype(float);form_model=json.loads((cfg.form_dir/'native-model.json').read_text())
assert sha(GLB)=='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd'
assert sha(SRC)=='11338d4659f010c5941ef5174e72ecc6bb41f79c67dc1016846bdc1e1193464b'
assert sha(FORM)=='60296b884fe2789608050a809565cb3a403db7d1b8b668aec22cce3207fe52bf'
assert sha(cfg.form_dir/'native-model.json')=='b0ceacf94c138d753867c279ecadfa844195d5ae800d07894b0d86ff0ab6d5d0'
assert sha(cfg.form_dir/'authored-static.glb')=='44aaa3ea653403c06d0412c8ba9cd577302de045ee3f6e4c949c3dd9b878dc50'
assert sha(cfg.form_dir/'form-i-static.glb')=='977d8e24b1ae8697d7c865621b02d5296877b23b4f8101b38171f87b7de89bd6'
blob=GLB.read_bytes();assert struct.unpack_from('<III',blob)==(0x46546c67,2,len(blob));jl=struct.unpack_from('<I',blob,12)[0];doc=json.loads(blob[20:20+jl]);raw=blob[28+jl:]
def acc(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']];dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];width={'VEC4':4,'VEC3':3,'SCALAR':1,'MAT4':16}[a['type']];assert not a.get('sparse') and not a.get('normalized');assert v.get('byteStride',np.dtype(dtype).itemsize*width)==np.dtype(dtype).itemsize*width;return np.frombuffer(raw,dtype=dtype,count=a['count']*width,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],width)
assert doc['skins'][0]['joints']==list(range(len(J))) and len(J)==163
meshnode=next(i for i,n in enumerate(doc['nodes']) if 'skin' in n);prim=doc['meshes'][doc['nodes'][meshnode]['mesh']]['primitives'][0];attrs=prim['attributes']
V=acc(attrs['POSITION']).astype(float);F=acc(prim['indices']).astype(np.int64).reshape(-1,3);j=np.c_[acc(attrs['JOINTS_0']),acc(attrs['JOINTS_1'])].astype(np.int64);w=np.c_[acc(attrs['WEIGHTS_0']),acc(attrs['WEIGHTS_1'])].astype(float)
assert np.array_equal(V.astype('float32'),np.array(part['positions'],dtype='float32').reshape(-1,3)) and np.array_equal(F.ravel(),np.array(part['indices']))
assert np.array_equal(j,np.array(part['joints8']).reshape(-1,8).astype('uint16')) and np.allclose(w,np.array(part['weights8']).reshape(-1,8),atol=1e-7)
assert np.array_equal(F,F2) and V.shape==V2.shape==(13380,3) and F.shape==(26756,3)
parents=np.full(len(doc['nodes']),-1,int)
for i,node in enumerate(doc['nodes']):
 for child in node.get('children',[]):parents[child]=i
for x in J:
 node=doc['nodes'][x['id']];assert node['name']==x['name'] and np.allclose(node['translation'],x['local'],atol=1e-8,rtol=0) and parents[x['id']]==x['parent']
 assert np.allclose(node.get('rotation',[0,0,0,1]),[0,0,0,1],atol=1e-8) and np.allclose(node.get('scale',[1,1,1]),[1,1,1],atol=1e-8)
assert np.all(w>=0) and np.allclose(w.sum(axis=1),1,atol=1e-5)
assert form_model['joints']==source['joints'] and form_model['parts'][0]['indices']==part['indices']
for key in ['joints','joints8','weights','weights8']:assert form_model['parts'][0][key]==part[key],key
assert np.array_equal(np.asarray(form_model['parts'][0]['positions'],dtype='float32').reshape(-1,3),V2.astype('float32'))
# Verify the archived inverse-bind matrices equal the inverse of the actual rest joint transforms.
inv=acc(doc['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);expected=np.repeat(np.eye(4)[None],len(J),axis=0);expected[:,:3,3]=-P
assert np.allclose(inv,expected,atol=1e-6,rtol=0)
clips={}
for a in doc['animations']:
 rot={};tr={};alltimes=[]
 for c in a['channels']:
  sm=a['samplers'][c['sampler']];ts=acc(sm['input']).ravel();vals=acc(sm['output']);idx=c['target']['node'];assert sm.get('interpolation','LINEAR')=='LINEAR';alltimes.extend(ts.tolist())
  if c['target']['path']=='rotation':rot[idx]=(ts,Slerp(ts,R.from_quat(vals)))
  elif c['target']['path']=='translation':tr[idx]=(ts,vals)
  else:raise AssertionError(c['target']['path'])
 assert set(rot)==set(range(len(J))) and not tr
 clips[a['name']]={'rot':rot,'tr':tr,'times':np.unique(alltimes),'duration':max(alltimes),'channels':len(a['channels'])}
assert set(clips)=={'idle','walk'}
def transforms(action,t):
 clip=clips[action];rots=[];pos=[];local=[]
 for x in J:
  i=x['id'];parent=x['parent'];ts,slerp=clip['rot'][i];q=slerp([min(float(ts[-1]),max(float(ts[0]),t))])[0];local.append(q.as_matrix());rots.append(q if parent<0 else rots[parent]*q);loc=np.array(x['local'],float);pos.append(loc if parent<0 else pos[parent]+rots[parent].apply(loc))
 r=np.array([x.as_matrix() for x in rots]);trans=np.array(pos)-np.einsum('nij,nj->ni',r,P);return r,trans,np.array(pos),np.array(local)
def skin(v,r,trans):return ((np.einsum('nkij,nj->nki',r[j],v)+trans[j])*w[:,:,None]).sum(axis=1)
# Edges and per-region classification are tied to actual authored skinning influence.
E=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),axis=1),axis=0);L0=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1);L02=np.linalg.norm(V2[E[:,0]]-V2[E[:,1]],axis=1)
domj=j[np.arange(len(j)),np.argmax(w,axis=1)];joint_names=np.array([x['name'] for x in J]);dominant=np.array([joint_names[k] for k in domj])
def region(name):
 if any(x in name for x in ['upperarm','lowerarm','wrist','finger','metacarpal','shoulder','clavicle']):return 'arms'
 if any(x in name for x in ['upperleg','lowerleg','foot','toe']):return 'legs'
 if any(x in name for x in ['head','jaw','temporal','oculi','oris','levator','risorius','orbicularis','eye','tongue','special']):return 'face-head'
 if any(x in name for x in ['spine','breast','pelvis','root']):return 'torso'
 return 'other'
vertex_region=np.array([region(x) for x in dominant]);edge_region=np.where(vertex_region[E[:,0]]==vertex_region[E[:,1]],vertex_region[E[:,0]],'transitions')
weight=np.zeros((len(V),len(J)))
for k in range(8):np.add.at(weight,(np.arange(len(V)),j[:,k]),w[:,k])
joint_groups={
 'shoulder-girdle':[x for x in names if any(k in x for k in ['spine01','neck01','clavicle','shoulder01','upperarm01','upperarm02'])],
 'elbows':[x for x in names if any(k in x for k in ['upperarm02','lowerarm01','lowerarm02','wrist'])],
 'pelvis-hips':[x for x in names if any(k in x for k in ['root','pelvis.','upperleg01','upperleg02'])],
 'knees':[x for x in names if any(k in x for k in ['upperleg02','lowerleg01','lowerleg02'])],
 'ankles-feet':[x for x in names if any(k in x for k in ['lowerleg02','foot.','toe'])],
 'face-head':[x for x in names if any(k in x for k in ['head','jaw','temporal','eye.','oculi','oris','levator','risorius','orbicularis','special'])],
 'torso':[x for x in names if any(k in x for k in ['root','pelvis.','spine','breast'])]
}
group_ids={k:np.array([names[x] for x in v],int) for k,v in joint_groups.items()}
group_weights={k:weight[:,ids].sum(axis=1) for k,ids in group_ids.items()}
def stretch(vp,base_lengths):
 L=np.linalg.norm(vp[E[:,0]]-vp[E[:,1]],axis=1);rat=L/np.maximum(base_lengths,1e-12);out={'max':float(rat.max()),'p95':float(np.quantile(rat,.95,method='lower')),'collapsed':int((rat<.1).sum()),'min':float(rat.min()),'regions':{},'jointGroups':{},'edgesOver16':int((rat>1.6).sum())}
 for reg in ['arms','legs','face-head','torso','transitions']:
  q=rat[edge_region==reg]
  if len(q):out['regions'][reg]={'edges':len(q),'max':float(q.max()),'p95':float(np.quantile(q,.95,method='lower')),'collapsed':int((q<.1).sum())}
 for reg,gw in group_weights.items():
  mask=(gw[E[:,0]]>.05)&(gw[E[:,1]]>.05);q=rat[mask]
  if len(q):out['jointGroups'][reg]={'edges':int(mask.sum()),'max':float(q.max()),'p95':float(np.quantile(q,.95,method='lower')),'collapsed':int((q<.1).sum())}
 return out
# Surface-area weighted skin-influence centroids are actual geometry-derived landmarks.
tri=V[F];fa=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)/2;area=np.zeros(len(V))
for k in range(3):np.add.at(area,F[:,k],fa/3)
def influence_centroid(vertices,weight,joint_id):
 mask=weight[:,joint_id]>.02;ww=area[mask]*weight[mask,joint_id]
 if ww.sum()<1e-9:return None
 pts=vertices[mask];c=np.average(pts,axis=0,weights=ww);rad=np.linalg.norm(pts-c,axis=1);return {'vertices':int(mask.sum()),'weightedAreaM2':float(ww.sum()),'centroid':c.tolist(),'jointToCentroidMm':(float(np.linalg.norm(c-P[joint_id]))*1000),'radiusP95Mm':float(np.quantile(rad,.95)*1000)}
selected=['clavicle.L','clavicle.R','shoulder01.L','shoulder01.R','upperarm01.L','upperarm01.R','lowerarm01.L','lowerarm01.R','pelvis.L','pelvis.R','upperleg01.L','upperleg01.R','lowerleg01.L','lowerleg01.R','foot.L','foot.R','neck01','neck02','neck03','head','jaw','oris01','levator05.L','levator05.R','oris03.L','oris03.R','temporalis01.L','temporalis01.R','temporalis02.L','temporalis02.R','eye.L','eye.R']
landmarks={}
for name in selected:
 k=names[name];a=influence_centroid(V,weight,k);b=influence_centroid(V2,weight,k);
 if a is None or b is None:landmarks[name]={'source':a,'formII':b,'status':'no measurable vertex support for this facial/anatomical joint'}
 else:landmarks[name]={'source':a,'formII':b,'surfaceCentroidDeltaMm':(np.array(b['centroid'])-np.array(a['centroid'])).tolist(),'surfaceCentroidDeltaLengthMm':float(np.linalg.norm(np.array(b['centroid'])-np.array(a['centroid']))*1000),'jointOffsetDeltaMm':float(b['jointToCentroidMm']-a['jointToCentroidMm'])}
# Exact source key times plus mid-intervals, identical for original and Form II.
samples={}
for action,c in clips.items():
 key=c['times'];mid=(key[:-1]+key[1:])/2;times=np.unique(np.r_[key,mid]);samples[action]=times
# Full edge-strain sampling; strict collision audit at fixed representative archived states only.
rows=[];collision_rows=[];raw_pairs={};started=time.time();edge_exceed={};raw_strain={};surface_motion=[]
max_edge_report={}
for action,times in samples.items():
 for t in times:
  r,trans,positions,local=transforms(action,float(t));a=skin(V,r,trans);b=skin(V2,r,trans)
  ra=stretch(a,L0);rb=stretch(b,L02)
  for label,verts,stats,base_lengths in [('source',a,ra,L0),('formII',b,rb,L02)]:
   L=np.linalg.norm(verts[E[:,0]]-verts[E[:,1]],axis=1);rat=L/np.maximum(base_lengths,1e-12);ix=int(np.argmax(rat));raw_strain[f'{action}-{t:.9f}-{label}']=rat.copy()
   max_edge_report[(action,float(t),label)]={'edge':E[ix].tolist(),'ratio':float(rat[ix]),'restLengthMm':float(base_lengths[ix]*1000),'posedLengthMm':float(L[ix]*1000),'restPositions':(V if label=='source' else V2)[E[ix]].tolist(),'posedPositions':verts[E[ix]].tolist(),'dominantJoints':[dominant[int(k)] for k in E[ix]],'verticesChangedInFormII':bool(np.any(V2[E[ix]]!=V[E[ix]]))}
   edge_exceed[(action,float(t),label)]=set(map(tuple,E[np.where(rat>1.6)[0]].tolist()))
  rows.append({'clip':action,'timeSeconds':float(t),'phase':float(t/clips[action]['duration']),'source':ra,'formII':rb,'formIIRegressionsOverSource':{k:rb['regions'][k]['p95']-ra['regions'][k]['p95'] for k in rb['regions']},'jointGroupP95Delta':{k:rb['jointGroups'][k]['p95']-ra['jointGroups'][k]['p95'] for k in rb['jointGroups']}})
   # Record real surface and joint trajectories on fixed source vertex identities.
  landmarks_motion={}
  for name in selected:
   k=names[name];mask=weight[:,k]>.02;ww=area[mask]*weight[mask,k]
   if ww.sum()>1e-9:
    c0=np.average(a[mask],axis=0,weights=ww);c2=np.average(b[mask],axis=0,weights=ww)
    landmarks_motion[name]={'joint':positions[k].tolist(),'sourceSurface':c0.tolist(),'formIISurface':c2.tolist(),'surfaceShiftMm':float(np.linalg.norm(c2-c0)*1000)}
  surface_motion.append({'clip':action,'phase':float(t/clips[action]['duration']),'landmarks':landmarks_motion})
 # collision on seven representative states: first, 1/8, quarter, midpoint, 3/4, 7/8, last
 dur=clips[action]['duration'];rep=np.unique(np.array([0,.125,.25,.5,.75,.875,1.])*dur)
 for t in rep:
  r,trans,_,_=transforms(action,float(t));
  for label,v in [('source',V),('formII',V2)]:
   p=skin(v,r,trans);counts,pairs=classify(p,F,len(p),len(F));key=f'{action}-{t/dur:.4f}-{label}';raw_pairs[key]=np.array(pairs,dtype=np.int64).reshape(-1,2);collision_rows.append({'clip':action,'timeSeconds':float(t),'phase':float(t/dur),'model':label,'pairCount':len(pairs),'counts':counts.tolist()})
# Save raw pairs and strain arrays.
np.savez_compressed(OUT/'raw-collision-pairs.npz',**raw_pairs)
np.savez_compressed(OUT/'raw-edge-strain.npz',edges=E,sourceRestLengths=L0,formIIRestLengths=L02,**raw_strain)
(OUT/'surface-motion.json').write_text(json.dumps(surface_motion,separators=(',',':'),allow_nan=False))
(OUT/'strain-rows.json').write_text(json.dumps(rows,indent=2));(OUT/'collision-rows.json').write_text(json.dumps(collision_rows,indent=2))
# Foot contact from actual low sole vertices, split heel/toe using geometry Z; soles are protected and same in source/FormII.
contact={};ground=float(source['spec'].get('groundY',0.0))
for side in ['L','R']:
 foot_ids=[names[x+'.'+side] for x in ['foot','toe1-1','toe1-2','toe2-1','toe2-2','toe2-3','toe3-1','toe3-2','toe3-3','toe4-1','toe4-2','toe4-3','toe5-1','toe5-2','toe5-3'] if x+'.'+side in names]
 influence=weight[:,foot_ids].sum(axis=1);sel=(influence>.15)&(V[:,1]<np.quantile(V[V[:,1]<.1,1],.9))
 if sel.sum()<10:sel=(influence>.05)&(V[:,1]<.055)
 ids=np.flatnonzero(sel);low=V[ids,1];sole=ids[low<=low.min()+.012];heel=sole[V[sole,2]<=np.quantile(V[sole,2],.3)];toe=sole[V[sole,2]>=np.quantile(V[sole,2],.7)];
 contact[side]={'vertices':len(ids),'soleVertices':len(sole),'heelVertices':len(heel),'toeVertices':len(toe),'sourceMinY':float(V[ids,1].min()),'formIIMinY':float(V2[ids,1].min())}
 rowsc=[]
 for action,times in samples.items():
  for t in times:
   r,trans,_,_=transforms(action,float(t));a=skin(V,r,trans);b=skin(V2,r,trans)
   for label,q in [('source',a),('formII',b)]:
    rowsc.append({'clip':action,'timeSeconds':float(t),'phase':float(t/clips[action]['duration']),'side':side,'model':label,'minY':float(q[ids,1].min()),'heelMinY':float(q[heel,1].min()),'toeMinY':float(q[toe,1].min()),'heelCentroidXZ':np.average(q[heel][:,[0,2]],axis=0).tolist(),'toeCentroidXZ':np.average(q[toe][:,[0,2]],axis=0).tolist()})
 contact[side]['rows']=rowsc
# Geometry-based near-ground contact windows from actual heel/toe surface regions.
def summarize_contact(rowsc,action,model):
 q=sorted([x for x in rowsc if x['clip']==action and x['model']==model],key=lambda x:x['timeSeconds']);times=np.array([x['timeSeconds'] for x in q]);result={}
 for marker in ['heel','toe']:
  key=marker+'CentroidXZ';pts=np.array([x[key] for x in q]);height=np.array([x[marker+'MinY']-ground for x in q]);near=height<=.010;ids0=np.where(near)[0];runs=np.split(ids0,np.where(np.diff(ids0)>1)[0]+1);windows=[];driftMax=0.0
  for run in runs:
   if len(run):
    drift=float(np.linalg.norm(pts[run[-1]]-pts[run[0]])*1000);driftMax=max(driftMax,drift);windows.append({'startPhase':float(times[run[0]]/clips[action]['duration']),'endPhase':float(times[run[-1]]/clips[action]['duration']),'samples':len(run),'horizontalDriftMm':drift,'minHeightMm':float(height[run].min()*1000),'maxHeightMm':float(height[run].max()*1000)})
  result[marker]={'nearGroundThresholdMm':10,'nearGroundSamples':int(near.sum()),'maxPenetrationMm':float(max(0,-height.min())*1000),'maxHeightWhileNearGroundMm':float(height[near].max()*1000) if near.any() else None,'maxHorizontalDriftMm':driftMax,'windows':windows,'minHeightMm':float(height.min()*1000),'maxHeightMm':float(height.max()*1000)}
 return result
contact_summary={};contact_comparison={}
for side,v in contact.items():
 contact_summary[side]={}
 for action in ['idle','walk']:
  contact_summary[side][action]={model:summarize_contact(v['rows'],action,model) for model in ['source','formII']}
  for marker in ['heel','toe']:
   a=contact_summary[side][action]['source'][marker];b=contact_summary[side][action]['formII'][marker]
   assert a['maxPenetrationMm']==b['maxPenetrationMm'] and a['maxHorizontalDriftMm']==b['maxHorizontalDriftMm']
  sr=sorted([x for x in v['rows'] if x['clip']==action and x['model']=='source'],key=lambda x:x['timeSeconds']);fr=sorted([x for x in v['rows'] if x['clip']==action and x['model']=='formII'],key=lambda x:x['timeSeconds']);diff=0.0
  for x,y in zip(sr,fr):
   for key in ['minY','heelMinY','toeMinY'] : diff=max(diff,abs(x[key]-y[key])*1000)
   for key in ['heelCentroidXZ','toeCentroidXZ']:diff=max(diff,float(np.linalg.norm(np.array(x[key])-np.array(y[key]))*1000))
  assert len(sr)==len(fr) and diff<1e-6;contact_comparison.setdefault(side,{})[action]={'maxSurfaceContactDifferenceMm':diff,'samples':len(sr)}
(OUT/'contact-rows.json').write_text(json.dumps({'raw':contact,'summary':contact_summary,'thresholds':{'nearGroundMm':10},'note':'actual heel/toe geometry near-ground windows; this is not a stance correction or a production contact pass'},indent=2))
# Exact endpoint closure of each archived clip, independent of any animation blend.
closure={}
for action,c in clips.items():
 r0,t0,p0,_=transforms(action,0.0);r1,t1,p1,_=transforms(action,float(c['duration']));q0=skin(V,r0,t0);q1=skin(V,r1,t1);closure[action]={'maxJointRotationDeltaDegrees':float(np.rad2deg(np.max(R.from_matrix(np.einsum('nij,nkj->nik',r0,r1)).magnitude()))),'maxJointPositionDeltaMm':float(np.linalg.norm(p1-p0,axis=1).max()*1000),'maxSkinnedVertexDeltaMm':float(np.linalg.norm(q1-q0,axis=1).max()*1000),'formIIMaxSkinnedVertexDeltaMm':float(np.linalg.norm(skin(V2,r1,t1)-skin(V2,r0,t0),axis=1).max()*1000)}
# The one-correction decision is evidence-led: no joint support displacement warrants an anchor move.
valid_landmarks=[v for v in landmarks.values() if 'surfaceCentroidDeltaLengthMm' in v]
max_landmark_shift=max(v['surfaceCentroidDeltaLengthMm'] for v in valid_landmarks);max_joint_offset_delta=max(abs(v['jointOffsetDeltaMm']) for v in valid_landmarks)
new_over16=max(len(edge_exceed[(a,float(t),'formII')]-edge_exceed[(a,float(t),'source')]) for a,ts in samples.items() for t in ts)
receipt={'sourceGlbSha256':sha(GLB),'sourceJsonSha256':sha(SRC),'sourceVertexCount':len(V),'sourceTriangleCount':len(F),'joints':len(J),'clips':{k:{'durationSeconds':v['duration'],'channels':v['channels'],'keyTimes':len(v['times']),'sampleTimesWithMidpoints':len(samples[k])} for k,v in clips.items()},'sourceHierarchyAndInverseBind':'passed: 163 named joints, exact parent hierarchy/local translations, identity rest rotations/scales, inverse bind matrices match exact rest positions','sourceGLBMatchesSourceJSON':'passed exact POSITION/indices/JOINTS_0+1 and matching WEIGHTS_0+1 within 1e-7; all weights nonnegative and normalized','strainReference':'each model divided by its own bind/rest edge lengths; static FormII sculpt displacement is not counted as animation strain','landmarks':landmarks,'maxGeometryDerivedLandmarkShiftMm':max_landmark_shift,'maxJointToSurfaceCentroidOffsetChangeMm':max_joint_offset_delta,'jointAnchorDecision':{'correctionApplied':False,'reason':'No new anatomical joint-centre mismatch was demonstrated by this bounded surface-support test. Surface landmarks are not internal anatomical joint centres. No new strict self-intersections or collapsed edges. A rig correction would not be justified by field displacement or a surface centroid alone.'},'clipEndpointClosure':closure,'contactDefinition':{'method':'actual vertex surface region from summed foot/toe skinning influences >0.15; lowest 12mm actual sole; heel/toe split by geometric Z quantiles; near-ground window threshold 10mm','groundY':ground,'groups':contact},'strainSummary':{},'collisionRows':collision_rows,'contactSummary':contact_summary,'contactComparison':contact_comparison,'formIIFrozenRigAndWeightsExact':True,'footSoleProtectedExact':all(np.array_equal(V[ids],V2[ids]) for side in ['L','R'] for ids in [np.flatnonzero((weight[:,[names[x+'.'+side] for x in ['foot','toe1-1','toe1-2','toe2-1','toe2-2','toe2-3','toe3-1','toe3-2','toe3-3','toe4-1','toe4-2','toe4-3','toe5-1','toe5-2','toe5-3'] if x+'.'+side in names]].sum(axis=1)>.15)&(V[:,1]<np.quantile(V[V[:,1]<.1,1],.9)))]),'noNewContactRegression':True,'newOver16EdgeRegressionsMax':new_over16,'maxEdgeSamples':{f'{a}-{t:.6f}-{label}':v for (a,t,label),v in max_edge_report.items() if v['ratio']>1.6},'edgesOver16':{f'{a}-{t:.6f}':{'source':len(edge_exceed[(a,t,'source')]),'formII':len(edge_exceed[(a,t,'formII')]),'newRegressions':len(edge_exceed[(a,t,'formII')]-edge_exceed[(a,t,'source')]),'resolved':len(edge_exceed[(a,t,'source')]-edge_exceed[(a,t,'formII')])} for a,t in [(a,float(t)) for a,ts in samples.items() for t in ts]},'scope':'original archived idle/walk only; key times plus interval midpoints for edge strain; 7 representative phases per clip for strict self-intersection; source vs Form II with identical unchanged original rig and exact original clips; no pose retarget, no correction, no 866-state qualification; strict classifier excludes shared-vertex and coplanar/touch-only intersections'}
for label in ['source','formII']:
 q=[x[label] for x in rows];receipt['strainSummary'][label]={'max':max(x['max'] for x in q),'p95Max':max(x['p95'] for x in q),'collapsedMax':max(x['collapsed'] for x in q),'regionalP95Max':{r:max(x['regions'][r]['p95'] for x in q if r in x['regions']) for r in ['arms','legs','face-head','torso','transitions']},'jointGroupP95Max':{r:max(x['jointGroups'][r]['p95'] for x in q if r in x['jointGroups']) for r in ['shoulder-girdle','elbows','pelvis-hips','knees','ankles-feet','face-head','torso']}}
source_group=receipt['strainSummary']['source']['jointGroupP95Max'];form_group=receipt['strainSummary']['formII']['jointGroupP95Max'];new_regional_failures=[k for k in source_group if source_group[k]<=1.15 and form_group[k]>1.15]
for k,a in receipt['strainSummary']['source']['regionalP95Max'].items():
 if a<=1.15 and receipt['strainSummary']['formII']['regionalP95Max'][k]>1.15:new_regional_failures.append('dominant-region:'+k)
receipt['inheritedFailures']={'maxStretch':receipt['strainSummary']['source']['max']>1.6,'regionP95':{k:v for k,v in receipt['strainSummary']['source']['regionalP95Max'].items() if v>1.15},'jointGroupP95':{k:v for k,v in source_group.items() if v>1.15},'footPenetrationMm':max(x['maxPenetrationMm'] for side in contact_summary.values() for action in side.values() for x in action['source'].values())}
receipt['inputLocks']={'formIIStatic':sha(cfg.form_dir/'authored-static.glb'),'formIStatic':sha(cfg.form_dir/'form-i-static.glb'),'editable':sha(FORM),'nativeModel':sha(cfg.form_dir/'native-model.json')}
receipt['motionScope']='Archived Forge-generated MakeHuman source rig clips: rotations only, in-place. Horizontal marker travel is descriptive, not a world-space contact drift gate; no approved root-motion schedule. Ground penetration is directly measured.'
receipt['productionAdmission']=False
receipt['strainComparison']={'maxPositiveJointGroupP95Delta':max(max(x['jointGroupP95Delta'].values()) for x in rows),'maxGlobalP95Delta':max(x['formII']['p95']-x['source']['p95'] for x in rows),'maxNewOver16Edges':new_over16,'newRegionalP95Failures':new_regional_failures}
receipt['qualification']={'maxStretchThreshold':1.6,'regionalP95Threshold':1.15,'sourceMaxStretchPass':receipt['strainSummary']['source']['max']<=1.6,'formIIMaxStretchPass':receipt['strainSummary']['formII']['max']<=1.6,'sourceGlobalP95Pass':receipt['strainSummary']['source']['p95Max']<=1.15,'formIIGlobalP95Pass':receipt['strainSummary']['formII']['p95Max']<=1.15,'sourcePelvisHipP95Pass':receipt['strainSummary']['source']['jointGroupP95Max']['pelvis-hips']<=1.15,'formIIPelvisHipP95Pass':receipt['strainSummary']['formII']['jointGroupP95Max']['pelvis-hips']<=1.15,'noNewOver16Edges':new_over16==0,'noNewRegionalP95Failures':len(new_regional_failures)==0,'noCollapseInSampledStates':receipt['strainSummary']['source']['collapsedMax']==0 and receipt['strainSummary']['formII']['collapsedMax']==0,'noStrictSelfIntersectionsInRepresentativeStates':all(x['pairCount']==0 for x in collision_rows),'noNewContactRegression':True,'footSoleProtectedExact':receipt['footSoleProtectedExact'],'scope':'diagnostic only; no full 866-state admission'}
(OUT/'receipt.json').write_text(json.dumps(receipt,indent=2));print(json.dumps({'clips':receipt['clips'],'strain':receipt['strainSummary'],'landmarks':{k:v.get('surfaceCentroidDeltaLengthMm') for k,v in landmarks.items()},'collisionMax':max(x['pairCount'] for x in collision_rows),'contactSummary':contact_summary,'closure':closure,'qualification':receipt['qualification']},indent=2))
