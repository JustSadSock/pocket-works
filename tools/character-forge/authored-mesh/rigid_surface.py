"""Optional exact-rig-independent surface-frame study. No production capability."""
import numpy as np
def rigid_fit(source,target):
 a=np.asarray(source,dtype=float);b=np.asarray(target,dtype=float)
 if a.shape!=b.shape or a.ndim!=2 or a.shape[1]!=3 or len(a)<3 or not np.isfinite(a).all() or not np.isfinite(b).all():raise ValueError('Invalid support')
 ac=a.mean(0);bc=b.mean(0);aa=a-ac;bb=b-bc
 sa=np.linalg.svd(aa,compute_uv=False);sb=np.linalg.svd(bb,compute_uv=False)
 if min(sa[1],sb[1])<1e-6 or min(sa[1]/sa[0],sb[1]/sb[0])<.02:raise ValueError('Degenerate support patch')
 u,s,vt=np.linalg.svd(aa.T@bb);sign=np.linalg.det(vt.T@u.T);r=vt.T@np.diag([1,1,sign])@u.T;t=bc-r@ac
 assert np.linalg.det(r)>.999999 and np.allclose(r.T@r,np.eye(3),atol=1e-10)
 return r,t,np.linalg.norm(a@r.T+t-b,axis=1)
def triangle_frame(v):
 a,b,c=np.asarray(v,dtype=float);x=b-a;x/=np.linalg.norm(x);z=np.cross(x,c-a);z/=np.linalg.norm(z);y=np.cross(z,x);return np.stack([x,y,z],axis=1)
def selftest():
 from scipy.spatial.transform import Rotation
 a=np.array([[0,0,0],[1,0,0],[0,1,0],[1,1,0.]])*.02;r0=Rotation.from_euler('xyz',[.5,-.3,.7]).as_matrix();t0=np.array([.1,-.2,.3]);r,t,e=rigid_fit(a,a@r0.T+t0);assert np.allclose(r,r0,atol=1e-12) and np.allclose(t,t0,atol=1e-12) and max(e)<1e-12
 for q in [a[:2],np.c_[np.arange(4),np.zeros((4,2))]]:
  try:rigid_fit(q,q)
  except ValueError:continue
  raise AssertionError('Degenerate input accepted')
 print('rigid surface analytic control passed')
if __name__=='__main__':selftest()
