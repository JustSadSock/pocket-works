"""Separate authored heel/flat/toe study on unchanged F geometry; no Cyclic49 modification."""
import json,sys,math,time
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R

def build_rocker(model):
 m=json.loads(json.dumps(model));j=m['joints'];by={p['name']:p for p in j};v=np.array(m['parts'][0]['positions']).reshape(-1,3);ground=.002;stride=.50;duty=.62;duration=1.18;frames=[];offsets=[];spec={'type':'heel-flat-toe-v1','groundY':ground,'strideM':stride,'duty':duty,'heelEnd':.115,'toeStart':.46,'phases':{},'scope':'authored sole geometry, two-bone sagittal IK; no accumulated game motion qualification'}
 p0={};angles={};limbs={}
 for side,sign,offset in [('L',1,0),('R',-1,.5)]:
  ids=np.flatnonzero((v[:,0]*sign>0)&(v[:,1]<.011));sole=ids[abs(v[ids,1]-ground)<1e-6];assert len(sole)>2
  # Exact extreme support vertices, not proxy coordinates.
  heel=int(sole[np.argmin(v[sole,2])]);toe=int(sole[np.argmax(v[sole,2])]);spec['phases'][side]={'offset':offset,'heelVertex':heel,'toeVertex':toe,'soleVertices':ids.tolist()}
  a,k,f=[np.array(by[side+'-'+name]['position']) for name in ['hip','knee','foot']];limbs[side]=(a,k,f,ids,heel,toe);p0[side]=[v[heel]-f,v[toe]-f]
 def qx(a):return [math.sin(a/2),0,0,math.cos(a/2)]
 def qa(axis,a):return [*(np.array(axis)*math.sin(a/2)),math.cos(a/2)]
 def smooth(u):u=np.clip(u,0,1);return u*u*(3-2*u)
 for i in range(193):
  p=i/192;t=p*2*math.pi;y=-.043+.005*(1-math.cos(2*t))/2;off=[0,y,stride*p];q=[[0,0,0,1] for _ in j];q[by['chest']['id']]=R.from_euler('YX',[.038*math.sin(t),.014*math.cos(2*t)]).as_quat().tolist();q[by['head']['id']]=qa([0,1,0],-.018*math.sin(t));
  for side,o in [('L',0),('R',.5)]:
   a,k,f,ids,heel,toe=limbs[side];local=(p+o)%1;stance=local<duty;u=local/duty if stance else (local-duty)/(1-duty);z=stride*duty/2-stride*local if stance else -stride*duty/2+stride*duty*smooth(u)
   if stance:
    theta=-.15*(1-smooth(local/spec['heelEnd'])) if local<spec['heelEnd'] else .20*smooth((local-spec['toeStart'])/(duty-spec['toeStart'])) if local>spec['toeStart'] else 0.;pivot=p0[side][0] if local<spec['heelEnd'] else p0[side][1];lift=0.
   else:
    theta=.20*(1-smooth(u))-.15*smooth(u);pivot=(1-smooth(u))*p0[side][1]+smooth(u)*p0[side][0];lift=.065*math.sin(math.pi*u)**2
   rot=R.from_rotvec([theta,0,0]);target=f+[0,lift,z]+pivot-rot.apply(pivot)
   if not stance:
    low=np.min(rot.apply(v[ids]-f)[:,1]+target[1]);target[1]+=max(0,ground-low)
   Y=a[1]+y-target[1];Z=target[2]-a[2];D=math.hypot(Y,Z);L1=np.linalg.norm(k-a);L2=np.linalg.norm(f-k);assert abs(L1-L2)<D<L1+L2,(p,side,D);ang=math.atan2(Z,Y)+math.acos(np.clip((L1**2+D**2-L2**2)/(2*L1*D),-1,1));kz=L1*math.sin(ang);ky=L1*math.cos(ang);lo=math.atan2(Z-kz,Y-ky);alpha=math.atan2(k[2]-a[2],a[1]-k[1]);beta=math.atan2(f[2]-k[2],k[1]-f[1]);q[by[side+'-hip']['id']]=qx(-ang+alpha);q[by[side+'-knee']['id']]=qx(-lo+ang-alpha+beta);q[by[side+'-foot']['id']]=qx(lo-beta+theta);q[by[side+'-shoulder']['id']]=qx(.18*math.cos(t+2*math.pi*o));q[by[side+'-elbow']['id']]=qx(-.045-.055*max(0,math.sin(t+2*math.pi*o)))
  frames.append(q);offsets.append(off)
 frames[-1]=frames[0];offsets[-1]=[0,offsets[0][1],stride];m['sampledWalk']={'rotations':frames,'offsets':offsets};m['spec']['contactSchedule']=spec;m['spec']['walkDuration']=duration;m['approval']='Research only: separate authored rocker control, no P0 admission';return m
if __name__=='__main__':
 src,dst=map(Path,sys.argv[1:3]);dst.mkdir(parents=True,exist_ok=True);t=time.perf_counter();m=build_rocker(json.loads((src/'model.json').read_text()));(dst/'model.json').write_text(json.dumps(m,separators=(',',':'),allow_nan=False));(dst/'face-regions.json').write_bytes((src/'face-regions.json').read_bytes());(dst/'eye-interface.json').write_bytes((src/'eye-interface.json').read_bytes());(dst/'motion-author-receipt.json').write_text(json.dumps({'seconds':time.perf_counter()-t,'keys':len(m['sampledWalk']['rotations']),'source':'F unchanged geometry and rig','scope':'separate authoring study'},indent=2))
