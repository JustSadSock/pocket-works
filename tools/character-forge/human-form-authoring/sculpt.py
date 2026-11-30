"""Artist-directed compact spatial fields. Immutable reference, deterministic replay."""
import numpy as np

def fields(p,op):
 c=np.asarray(op['center'],float);r=np.asarray(op['radii'],float);A=np.asarray(op.get('frame',np.eye(3)),float)
 if c.shape!=(3,) or r.shape!=(3,) or not np.isfinite(np.r_[c,r]).all() or np.any(r<=0):raise ValueError('Invalid region')
 if A.shape!=(3,3) or not np.allclose(A@A.T,np.eye(3),atol=1e-8) or np.linalg.det(A)<0:raise ValueError('Invalid frame')
 for s in ([1,-1] if op.get('mirror') else [1]):
  h=np.array([s,1,1]);q=(p*h-c)@A.T;yield q,np.linalg.norm(q/r,axis=1),A,h

def apply(p,ops,masks):
 p=np.asarray(p,float);assert p.ndim==2 and p.shape[1]==3 and np.isfinite(p).all();guard=np.ones(len(p));total=np.zeros_like(p);rows=[];ids=set()
 for m in masks:
  a=m['inner'];assert 0<=a<1
  for _,rho,_,_ in fields(p,m):
   t=np.clip((rho-a)/(1-a),0,1);guard*=t**3*(10+t*(-15+6*t))
 for o in ops:
  if o['id'] in ids:raise ValueError('Duplicate operation')
  ids.add(o['id']);d=np.asarray(o.get('delta',[0,0,0]),float);s=np.asarray(o.get('scale',[0,0,0]),float)
  if d.shape!=(3,) or s.shape!=(3,) or not np.isfinite(np.r_[d,s]).all():raise ValueError('Invalid field')
  u=np.zeros_like(p)
  for q,rho,A,h in fields(p,o):u+=((d+q*s)@A)*h*np.maximum(0,1-rho*rho)[:,None]**3
  u*=guard[:,None];total+=u;rows.append(dict(id=o['id'],affected=int(np.any(u!=0,axis=1).sum()),maxMm=float(np.linalg.norm(u,axis=1).max()*1000)))
 out=p+total;out[np.all(total==0,axis=1)]=p[np.all(total==0,axis=1)];return out,rows,guard
