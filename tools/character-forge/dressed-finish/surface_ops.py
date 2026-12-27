"""Reusable, region-scoped art operations, independent of character recipe."""
import numpy as np
from scipy.sparse import csr_matrix

def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def band(x,a,b,w):return smooth(a-w,a+w,x)*(1-smooth(b-w,b+w,x))
def paint(c,target,mask):return c*(1-mask[:,None])+np.asarray(target)*mask[:,None]
def region(f,labels,n,wanted):
 mask=np.zeros(n,bool);mask[np.unique(f[np.isin(labels,wanted)])]=True;return mask
def normals(v,f):
 q=v[f];n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);out=np.zeros_like(v)
 for k in range(3):np.add.at(out,f[:,k],n)
 return out/np.maximum(np.linalg.norm(out,axis=1)[:,None],1e-14)
def relax(v,f,field,steps=3,strength=.48):
 e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);i,j=np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]];A=csr_matrix((np.ones(len(i)),(i,j)),shape=(len(v),len(v)));d=np.maximum(np.asarray(A.sum(1)).ravel(),1);q=v.copy()
 for _ in range(steps):q+=strength*field[:,None]*(A@q/d[:,None]-q)
 return q
def relief(v,axis,amplitude,field):return v+np.asarray(axis)*amplitude*field[:,None]
def edge_field(s,edge,width):return 1-smooth(width*.35,width,abs(s-edge))
