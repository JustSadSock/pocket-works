"""Artist-directed rest-space fields: compact regions and landmark-chain rails."""
import numpy as np

def fields(p,op):
 c=np.asarray(op['center'],float);r=np.asarray(op['radii'],float);A=np.asarray(op.get('frame',np.eye(3)),float)
 if c.shape!=(3,) or r.shape!=(3,) or not np.isfinite(np.r_[c,r]).all() or np.any(r<=0):raise ValueError('Invalid region')
 if A.shape!=(3,3) or not np.allclose(A@A.T,np.eye(3),atol=1e-8) or np.linalg.det(A)<0:raise ValueError('Invalid frame')
 for s in ([1,-1] if op.get('mirror') else [1]):
  h=np.array([s,1,1]);q=(p*h-c)@A.T;yield q,np.linalg.norm(q/r,axis=1),A,h

def _catmull(a,b,c,d,t):
 t2=t*t;t3=t2*t
 return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)

def _chain_field(p,op):
 pts=op.get('points',[]);r=np.asarray(op.get('radii',[]),float);cap=float(op.get('cap',0));ref=np.asarray(op.get('reference',[0,0,1]),float)
 if len(pts)<2 or r.shape!=(2,) or np.any(r<=0) or not np.isfinite(r).all() or not np.isfinite(cap) or cap<=0 or ref.shape!=(3,) or not np.isfinite(ref).all() or np.linalg.norm(ref)<1e-9:raise ValueError('Invalid landmark chain')
 pos=np.asarray([x['position'] for x in pts],float);delta=np.asarray([x['delta'] for x in pts],float)
 if pos.shape!=(len(pts),3) or delta.shape!=pos.shape or not np.isfinite(pos).all() or not np.isfinite(delta).all() or np.any(np.linalg.norm(np.diff(pos,axis=0),axis=1)<1e-8):raise ValueError('Invalid chain controls')
 # Catmull-Rom samples preserve each authored landmark and provide a C1 rail.
 samples=[];vectors=[];steps=12
 for i in range(len(pos)-1):
  p0=pos[max(0,i-1)];p1=pos[i];p2=pos[i+1];p3=pos[min(len(pos)-1,i+2)]
  d0=delta[max(0,i-1)];d1=delta[i];d2=delta[i+1];d3=delta[min(len(pos)-1,i+2)]
  for j in range(steps):
   t=j/steps;samples.append(_catmull(p0,p1,p2,p3,t));vectors.append(_catmull(d0,d1,d2,d3,t))
 samples.append(pos[-1]);vectors.append(delta[-1]);samples=np.asarray(samples);vectors=np.asarray(vectors)
 out=np.zeros_like(p)
 for sign in ([1,-1] if op.get('mirror') else [1]):
  h=np.array([sign,1,1]);v=p;curve=samples*h;dv=vectors*h
  best=np.full(len(p),np.inf);weight=np.zeros(len(p));disp=np.zeros_like(p)
  first_t=curve[1]-curve[0];first_t/=max(np.linalg.norm(first_t),1e-12)
  last_t=curve[-1]-curve[-2];last_t/=max(np.linalg.norm(last_t),1e-12)
  for i in range(len(curve)-1):
   a=curve[i];ab=curve[i+1]-a;length=np.linalg.norm(ab)
   if length<1e-10:continue
   tangent=ab/length;projection=np.clip(((v-a)@ab)/(length*length),0,1);q=a+projection[:,None]*ab
   diff=v-q;axis=ref/np.linalg.norm(ref)
   normal=np.cross(tangent,axis)
   if np.linalg.norm(normal)<1e-7:
    axis=np.array([1.,0,0]) if abs(tangent[0])<.8 else np.array([0.,1,0]);normal=np.cross(tangent,axis)
   normal/=np.linalg.norm(normal);binormal=np.cross(tangent,normal);binormal/=np.linalg.norm(binormal)
   x=diff@normal/r[0];y=diff@binormal/r[1];rho2=x*x+y*y
   # End caps fade smoothly along the tangent, avoiding abrupt rail cutoffs.
   capw=np.ones(len(p))
   if i==0:
    before=np.maximum(0,-((v-curve[0])@first_t));u=np.clip(before/cap,0,1);capw*=1-u*u*(3-2*u)
   if i==len(curve)-2:
    after=np.maximum(0,(v-curve[-1])@last_t);u=np.clip(after/cap,0,1);capw*=1-u*u*(3-2*u)
   w=np.maximum(0,1-rho2)**3*capw
   # Closest geometric rail segment wins; continuous control interpolation.
   dist2=np.sum(diff*diff,axis=1)
   take=dist2<best
   if np.any(take):
    best[take]=dist2[take];weight[take]=w[take];disp[take]=(dv[i][None,:]*(1-projection[take,None])+dv[i+1][None,:]*projection[take,None])
  out+=disp*weight[:,None]
 return out

def apply(p,ops,masks):
 p=np.asarray(p,float);assert p.ndim==2 and p.shape[1]==3 and np.isfinite(p).all();guard=np.ones(len(p));total=np.zeros_like(p);rows=[];ids=set()
 for m in masks:
  a=m['inner'];assert 0<=a<1
  for _,rho,_,_ in fields(p,m):
   t=np.clip((rho-a)/(1-a),0,1);guard*=t**3*(10+t*(-15+6*t))
 for o in ops:
  if o['id'] in ids:raise ValueError('Duplicate operation')
  ids.add(o['id'])
  if o.get('type')=='landmark-chain':u=_chain_field(p,o)
  else:
   d=np.asarray(o.get('delta',[0,0,0]),float);s=np.asarray(o.get('scale',[0,0,0]),float)
   if d.shape!=(3,) or s.shape!=(3,) or not np.isfinite(np.r_[d,s]).all():raise ValueError('Invalid field')
   u=np.zeros_like(p)
   for q,rho,A,h in fields(p,o):u+=((d+q*s)@A)*h*np.maximum(0,1-rho*rho)[:,None]**3
  u*=guard[:,None];total+=u;rows.append(dict(id=o['id'],type=o.get('type','ellipsoid'),affected=int(np.any(u!=0,axis=1).sum()),maxMm=float(np.linalg.norm(u,axis=1).max()*1000)))
 out=p+total;out[np.all(total==0,axis=1)]=p[np.all(total==0,axis=1)];return out,rows,guard
