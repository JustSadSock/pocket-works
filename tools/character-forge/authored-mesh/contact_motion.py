"""Standalone authored leg IK; source Cyclic49 immutable. No Core changes."""
from lower_depth import *
from scipy.optimize import least_squares
from copy import deepcopy
from rigid_surface import rigid_fit
import hashlib
from time import perf_counter
start=perf_counter();final=Path(sys.argv[6]);root=Path(sys.argv[7]);model=json.loads(Path(sys.argv[8]).read_text());g0=decode(final);ground=float(model['spec']['groundY']);spec_stride=float(model['spec']['gaitStride']);qualified=json.loads(Path(sys.argv[9]).read_text());stride=float(qualified['contact']['loop']['rootDelta'][2]);assert qualified['contact']['gate'] and qualified['contact']['threeCycleGate'];root_delta=transforms('walk',1)[2][0]-transforms('walk',0)[2][0];assert np.linalg.norm(root_delta-np.array([0,0,stride]))<1e-5
source=json.loads((root/'v12-source-foot-surface.json').read_text());ref=json.loads((root/'v10-reference-trajectory.json').read_text());marks=np.array([[[r[s][k] for k in ['heel','toe']] for s in ['L','R']] for r in source['frames']]);N=len(marks)-1;dt=ref['durationSeconds']/N;lo=marks[:,:,:,1].min();speed=np.array([np.linalg.norm(marks[min(N,i+1)]-marks[max(0,i-1)],axis=-1)/((1 if i in (0,N) else 2)*dt) for i in range(N+1)]);legacy=(marks[:,:,:,1]-lo<.045)&(speed<.28);support=legacy.copy();delta=marks[:,:,0,1]-marks[:,:,1,1]
for i in range(N+1):
 for j in range(2):
  if support[i,j].all() and abs(delta[i,j])>.012:support[i,j,0 if delta[i,j]>0 else 1]=False
def active(phase):
 x=phase*N;i=min(N,int(np.floor(x+1e-9)));return support[i].copy() if abs(x-i)<1e-8 else support[i]&support[min(N,i+1)]
(out/'source-contact-schedule.json').write_text(json.dumps({'method':'exact motion-study-v12.mjs height<.045m, speed<.28m/s, rocker delta>.012m; motion-continuous-v15.mjs intersection of labels between original keys','sourceSha256':hashlib.sha256((root/'v12-source-foot-surface.json').read_bytes()).hexdigest(),'referenceSha256':hashlib.sha256((root/'v10-reference-trajectory.json').read_bytes()).hexdigest(),'duration':ref['durationSeconds'],'sourceGround':float(lo),'marks':marks.tolist(),'speed':speed.tolist(),'legacy':legacy.tolist(),'support':support.tolist()},indent=2))
names={j['name']:j['id'] for j in J};boots=[]
for s in ['L','R']:
 v,f,j,w=g0[0]['boot '+s];ids=np.where(v[:,1]<=v[:,1].min()+.012)[0];z=v[ids,2];h,t=z.min(),z.max();regions=[ids[z<=h+.25*(t-h)],ids[z>=t-.25*(t-h)]];assert all(len(x)>0 for x in regions);chain=[names[x+'.'+s] for x in ['upperleg01','upperleg02','lowerleg01','lowerleg02','foot']];assert set(np.unique(j[w>0]))<=set(chain);boots.append((v,f,j,w,regions,chain))
def align(a,b):
 a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);dot=np.clip(a@b,-1,1);n=np.linalg.norm(c)
 if n<1e-10:
  if dot>0:return np.eye(3)
  axis=np.cross(a,[1.,0,0] if abs(a[0])<.9 else [0.,1,0]);return R.from_rotvec(np.pi*axis/np.linalg.norm(axis)).as_matrix()
 return R.from_rotvec(c/n*np.arctan2(n,dot)).as_matrix()
def solve(base,boot,x):
 r,t,p,loc=base;v,f,j,w,regions,chain=boot;h,h2,k,k2,a=chain;H,K,A=p[[h,k,a]];l1=np.linalg.norm(K-H);l2=np.linalg.norm(A-K);target=A+x[:3];d=target-H;distance=np.linalg.norm(d);distance2=np.clip(distance,abs(l1-l2)+1e-5,l1+l2-1e-5);axis=d/distance;target=H+axis*distance2;pole=K-H-axis*((K-H)@axis);pole/=max(1e-12,np.linalg.norm(pole));along=(l1*l1-l2*l2+distance2*distance2)/(2*distance2);kn=H+axis*along+pole*np.sqrt(max(0,l1*l1-along*along));rh=align(K-H,kn-H)@r[h];rk=align(A-K,target-kn)@r[k];rk2=rk@loc[k2];pa2=kn+rk@np.array(J[k2]['local']);ra=R.from_rotvec(r[a][:,0]*x[3]).as_matrix()@r[a];rr=r.copy();tt=t.copy();rr[k2]=rk2;rr[a]=ra;tt[k2]=pa2-rk2@P[k2];tt[a]=target-ra@P[a];d=skin(v,j,w,rr,tt);angles=[R.from_matrix(r[h].T@rh).magnitude(),R.from_matrix(r[k].T@rk).magnitude(),abs(x[3])];lh=r[J[h]['parent']].T@rh;lk=(rh@loc[h2]).T@rk;la=rk2.T@ra
 return d,{h:lh,k:lk,a:la},angles,float(np.linalg.norm(target-(A+x[:3])))
def stats(v,regions):return np.array([v[x].mean(0) for x in regions]),np.array([v[x,1].min() for x in regions])
phases=np.arange(97)/96;bases=[transforms('walk',float(p)) for p in phases];active97=np.array([active(float(p)) for p in phases]);original=np.array([[skin(b[0],b[2],b[3],base[0],base[1]) for b in boots] for base in bases]);targets=np.full((97,2,2,2),np.nan)
for side in range(2):
 for k in range(2):
  ids=np.flatnonzero(active97[:,side,k]);runs=np.split(ids,np.where(np.diff(ids)>1)[0]+1)
  for run in runs:
   if len(run):targets[run,side,k]=np.median([stats(original[i,side],boots[side][4])[0][k,[0,2]] for i in run],axis=0)
keys={};corrections=np.zeros((97,2,4));solver_rows=[]
for side,b in enumerate(boots):
 activeids=np.flatnonzero(active97[:,side].any(1));assert len(activeids)
 def opt(i,prior,stance):
  def residual(x):
   d,_,ang,reach=solve(bases[i],b,x);center,mins=stats(d,b[4]);r=[]
   for k in range(2):
    if stance[k]:r.extend((center[k,[0,2]]-targets[i,side,k])*1000);r.append((mins[k]-ground)*1000)
   r.append(max(0,ground-.001-d[:,1].min())*1500);r.extend((x-prior)*np.array([80,80,80,3.]));r.extend(np.maximum(0,np.array(ang)-np.deg2rad(12))*40);r.append(reach*2000);return np.array(r)
  return least_squares(residual,prior,bounds=([-0.065,-0.065,-0.065,-.20],[.065,.065,.065,.20]),max_nfev=25,ftol=1e-5,xtol=1e-5,gtol=1e-5).x
 for i in activeids:corrections[i,side]=opt(i,np.zeros(4),active97[i,side])
 for k in range(4):
  ix=np.r_[activeids-96,activeids,activeids+96];val=np.tile(corrections[activeids,side,k],3);order=np.argsort(ix,kind='stable');corrections[:,side,k]=np.interp(np.arange(97),ix[order],val[order])
 for i in np.flatnonzero(~active97[:,side].any(1)):corrections[i,side]=opt(i,corrections[i,side],active97[i,side])
 for i,base in enumerate(bases):
  d,rot,ang,reach=solve(base,b,corrections[i,side]);solver_rows.append({'phase':float(phases[i]),'side':['L','R'][side],'correctionMetresRadians':corrections[i,side].tolist(),'worldCorrectionDeg':np.rad2deg(ang).tolist(),'reachResidualMm':reach*1000})
  for j,m in rot.items():keys.setdefault(j,[]).append(R.from_matrix(m).as_quat())
print('solver complete',perf_counter()-start,flush=True)
blob=final.read_bytes();njson=struct.unpack_from('<I',blob,12)[0];g=deepcopy(g0[3]);binary=bytearray(blob[28+njson:]);original_binary=bytes(binary)
def append(values,typ):
 ar=np.asarray(values,dtype='<f4');assert np.isfinite(ar).all();binary.extend(b'\0'*(-len(binary)%4));offset=len(binary);binary.extend(ar.tobytes());g['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':ar.nbytes});ac={'bufferView':len(g['bufferViews'])-1,'componentType':5126,'count':len(ar),'type':typ}
 if typ=='SCALAR':ac.update(min=[float(ar.min())],max=[float(ar.max())])
 g['accessors'].append(ac);return len(g['accessors'])-1
orig=next(x for x in g['animations'] if x['name']=='walk');a=deepcopy(orig);a['name']='artisan-walk-contact-ik-v2';duration=float(clips['walk'][0][0][0][-1]);ts=append(phases*duration,'SCALAR')
for c in a['channels']:
 j=c['target']['node']
 if c['target']['path']!='rotation' or j not in keys:continue
 q=np.array(keys[j])
 for i in range(1,len(q)):
  if q[i-1]@q[i]<0:q[i]*=-1
 a['samplers'][c['sampler']]={'input':ts,'output':append(q,'VEC4'),'interpolation':'LINEAR'}
g['animations'].append(a)
idle=deepcopy(next(x for x in g['animations'] if x['name']=='idle'));idle['name']='artisan-idle-contact-ik-v2';idlekeys={};ibase=transforms('idle',0)
for b in boots:
 v,f,j,w,regions,chain=b;initial=skin(v,j,w,ibase[0],ibase[1]);centers,_=stats(initial,regions)
 def cost(x):
  d,_,ang,reach=solve(ibase,b,x);c,m=stats(d,regions);return np.r_[(c[:,[0,2]]-centers[:,[0,2]]).ravel()*1000,(m-ground)*1000,max(0,ground-.001-d[:,1].min())*1500,x*np.array([80,80,80,3.]),np.maximum(0,np.array(ang)-np.deg2rad(12))*40,reach*2000]
 x=least_squares(cost,np.zeros(4),bounds=([-0.065,-0.065,-0.065,-.20],[.065,.065,.065,.20]),max_nfev=25).x;_,ro,ang,reach=solve(ibase,b,x)
 for j,m in ro.items():idlekeys[j]=R.from_matrix(m).as_quat()
 solver_rows.append({'phase':0,'side':'L' if b is boots[0] else 'R','clip':idle['name'],'correctionMetresRadians':x.tolist(),'worldCorrectionDeg':np.rad2deg(ang).tolist(),'reachResidualMm':reach*1000})
for c in idle['channels']:
 j=c['target']['node']
 if c['target']['path']=='rotation' and j in idlekeys:
  sm=idle['samplers'][c['sampler']];t=clips['idle'][0][j][0];sm['output']=append(np.tile(idlekeys[j],(len(t),1)),'VEC4')
g['animations'].append(idle)
# Only the newly authored clips need new support samples. Reuse frozen rigid_fit.
def cur(i):
 ac=g['accessors'][i];v=g['bufferViews'][ac['bufferView']];return np.frombuffer(binary,dtype='<f4',count=ac['count']*{'SCALAR':1,'VEC3':3,'VEC4':4}[ac['type']],offset=v.get('byteOffset',0)+ac.get('byteOffset',0)).reshape(ac['count'],-1).copy()
for ac in [a,idle]:
 rot={};tr={}
 for c in ac['channels']:
  j=c['target']['node'];sm=ac['samplers'][c['sampler']];tt=cur(sm['input']).ravel();vv=cur(sm['output'])
  if j>=len(J):continue
  if c['target']['path']=='rotation':rot[j]=(tt,Slerp(tt,R.from_quat(vv)))
  elif c['target']['path']=='translation':tr[j]=(tt,vv)
 assert set(rot)==set(range(len(J)));clips[ac['name']]=(rot,tr)
 times=phases*duration if ac is a else cur(ac['samplers'][0]['input']).ravel();timeid=ts if ac is a else ac['samplers'][0]['input']
 for group in g['extras']['rigidSurfaceStudy']['groups']:
  v,f,j,w=g0[0][group['host']];ids=group['supportVertexIds'];rest=v[ids];q=[];pos=[];err=[]
  for phase in times/times[-1]:
   r,t,_,_=transforms(ac['name'],float(phase));m,shift,e=rigid_fit(rest,skin(v,j,w,r,t)[ids]);z=R.from_matrix(m).as_quat();z=-z if q and q[-1]@z<0 else z;q.append(z);pos.append(shift);err.append(float(max(e)*1000))
  for c in ac['channels']:
   if c['target']['node']!=group['node']:continue
   key=c['target']['path'];ac['samplers'][c['sampler']]={'input':timeid,'output':append(q if key=='rotation' else pos,'VEC4' if key=='rotation' else 'VEC3'),'interpolation':'LINEAR'}
  group['clips'][ac['name']]={'keys':len(times),'maxSupportFitErrorMm':max(err)}
g['buffers'][0]['byteLength']=len(binary);g['extras']['authoredMotion']={'sourceSha256':hashlib.sha256(blob).hexdigest(),'name':a['name'],'sourceContact':'exact frozen source algorithm','modifiedJointIds':sorted(keys),'scope':'separate unqualified clips; original clips, root and unrelated channels unchanged; new rigid channels from frozen rigid_fit'};js=json.dumps(g,separators=(',',':'),allow_nan=False).encode();js+=b' '*(-len(js)%4);path=out/'authored-motion.glb';path.write_bytes(struct.pack('<III',0x46546c67,2,28+len(js)+len(binary))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(binary),0x004e4942)+binary)
bb=path.read_bytes();ln=struct.unpack_from('<I',bb,12)[0];ng=json.loads(bb[20:20+ln]);nr=bb[28+ln:];assert nr[:len(original_binary)]==original_binary and ng['animations'][:len(g0[3]['animations'])]==g0[3]['animations'] and ng['nodes']==g0[3]['nodes'] and ng['meshes']==g0[3]['meshes'] and ng['skins']==g0[3]['skins']
def rd(i):
 a=ng['accessors'][i];v=ng['bufferViews'][a['bufferView']];return np.frombuffer(nr,dtype='<f4',count=a['count']*{'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
for clip in ng['animations']:
 rot={};tr={}
 for c in clip['channels']:
  j=c['target']['node'];s=clip['samplers'][c['sampler']];t=rd(s['input']).ravel();v=rd(s['output'])
  if j>=len(J):continue
  if c['target']['path']=='rotation':rot[j]=(t,Slerp(t,R.from_quat(v)))
  elif c['target']['path']=='translation':tr[j]=(t,v)
 clips[clip['name']]=(rot,tr)
rows=[];summary={}
for clip in ['walk',a['name'],'idle',idle['name']]:
 isidle='idle' in clip;travel=0 if isidle else stride
 sample=[];rt=[];pp=[]
 for k in range(385):
  phase=k/384;r,t,p,l=transforms(clip,phase);sample.append([skin(b[0],b[2],b[3],r,t) for b in boots]);rt.append(r);pp.append(p)
 samples=np.array(sample);pp=np.array(pp);rt=np.array(rt);anchors={};maxpen=maxvertical=maxdrift=maxfloat=0.;count=0
 for cycle in range(3):
  for k in range(385 if cycle==2 else 384):
   phase=k/384;act=np.ones((2,2),bool) if isidle else active(phase)
   for side,b in enumerate(boots):
    v=samples[k,side].copy();v[:,2]+=cycle*travel;cen,mins=stats(v,b[4]);pen=max(0,ground-v[:,1].min())*1000;maxpen=max(maxpen,pen);row={'clip':clip,'cycle':cycle,'phase':phase,'side':['L','R'][side],'penetrationMm':pen,'active':act[side].tolist(),'soleMinMm':float((v[:,1].min()-ground)*1000),'heelToe':[]}
    for region in range(2):
     key=side,region;vertical=float((mins[region]-ground)*1000);drift=None
     if act[side,region]:
      count+=1;anchors.setdefault(key,cen[region].copy());drift=float(np.linalg.norm((cen[region]-anchors[key])[[0,2]])*1000);maxdrift=max(maxdrift,drift);maxvertical=max(maxvertical,abs(vertical));maxfloat=max(maxfloat,vertical)
     else:anchors.pop(key,None)
     row['heelToe'].append({'verticalMm':vertical,'driftMm':drift})
    tri=v[b[1]];near=(tri[:,:,1].min(1)>=ground-.003)&(tri[:,:,1].max(1)<=ground+.003);area=np.abs(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])[:,1])/2;row['projectedNearGroundTriangleAreaCm2']=float(area[near].sum()*1e4);rows.append(row)
 root=pp[:,0];step=np.diff(pp,axis=0);rotstep=R.from_matrix((rt[:-1].transpose(0,1,3,2)@rt[1:]).reshape(-1,3,3)).magnitude().reshape(384,-1);seam=R.from_matrix(rt[-1].transpose(0,2,1)@rt[0]).magnitude();seamroot=root[-1]-root[0]-[0,0,travel];summary[clip]={'penetrationMm':maxpen,'verticalMm':maxvertical,'driftMm':maxdrift,'floatMm':maxfloat,'activeSamples':count,'maxJointStepDeg':float(np.rad2deg(rotstep.max())),'maxLoopJointDeg':float(np.rad2deg(seam.max())),'rootLoopResidualMm':float(np.linalg.norm(seamroot)*1000),'maxPelvisStepMm':float(np.linalg.norm(step[:,0],axis=1).max()*1000),'strideM':travel,'legacySpecGaitStrideM':spec_stride,'contactGate':bool(maxpen<=3 and maxvertical<=10 and maxdrift<=10 and count>0 and np.rad2deg(seam.max())<=10 and np.linalg.norm(seamroot)*1000<=10)}
report={'method':'contact-driven leg IK; exact source labels, actual new shoe sole regions using frozen 12mm/quarter-extent rule; six local joint tracks changed, 97 keys, original clips and root unchanged; re-bake new rigid tracks by frozen rigid_fit','sourceSha256':hashlib.sha256(blob).hexdigest(),'outputSha256':hashlib.sha256(bb).hexdigest(),'summary':summary,'rows':rows,'solver':solver_rows,'seconds':perf_counter()-start,'qualified':False,'scope':'385 samples x3, projected near-ground triangle area may double count shell layers, no independent runtime or full costume qualification; no crossfade/accumulated game root motion'};(out/'authored-motion-report.json').write_text(json.dumps(report,separators=(',',':'),allow_nan=False));print(json.dumps(summary,indent=2))
