"""Topology-preserving relief patch extrusion. Explicit oriented boundary; no hidden shells."""
import numpy as np
from collections import Counter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

def connected_patch(f,mask):
 ids=np.flatnonzero(mask);t=f[ids];e=np.sort(np.stack([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]],1).reshape(-1,2),1);own=np.repeat(np.arange(len(t)),3);_,inv,c=np.unique(e,axis=0,return_inverse=True,return_counts=True);order=np.argsort(inv,kind='stable');starts=np.r_[0,np.cumsum(c)[:-1]];pairs=own[order[np.c_[starts[c==2],starts[c==2]+1]]];g=coo_matrix((np.ones(len(pairs)*2),(np.r_[pairs[:,0],pairs[:,1]],np.r_[pairs[:,1],pairs[:,0]])),shape=(len(t),len(t))).tocsr();n,labels=connected_components(g,directed=False);keep=ids[labels==np.argmax(np.bincount(labels))];out=np.zeros(len(f),bool);out[keep]=True;return out

def extrude_patch(v,f,j,w,c,labels,mask,displacement,side_color,cap_color=None):
 """Replace chosen faces with elevated cap; close oriented rim in same manifold surface.
 Copy skin weights exactly at the seam; no cross-surface transfer.
 No claim of physical safety until independent audit.
 """
 mask=connected_patch(f,mask)
 for _ in range(16):
  t=f[mask];de=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);_,ii,cc=np.unique(np.sort(de,1),axis=0,return_inverse=True,return_counts=True);deg=Counter(de[cc[ii]==1].ravel());bad=[k for k,x in deg.items() if x!=2]
  if not bad:break
  mask=connected_patch(f,mask&~np.isin(f,bad).any(1))
 t=f[mask];direct=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);keys=np.sort(direct,1);_,inv,cnt=np.unique(keys,axis=0,return_inverse=True,return_counts=True);assert cnt.max()==2;rim=direct[cnt[inv]==1];degree=Counter(rim.ravel());assert len(rim)>2 and set(degree.values())=={2};boundary=np.unique(rim);inside=np.setdiff1d(np.unique(t),boundary);assert not np.intersect1d(inside,np.unique(f[~mask])).size
 lookup=np.arange(len(v));lookup[boundary]=np.arange(len(v),len(v)+len(boundary));delta=np.broadcast_to(displacement,v.shape);q=np.r_[v.copy(),v[boundary]+delta[boundary]];q[inside]+=delta[inside];color=np.r_[c.copy(),c[boundary].copy()];color[boundary]=np.asarray(side_color)
 if cap_color is not None:color[lookup[np.unique(t)]]=np.asarray(cap_color)
 g=f.copy();g[mask]=lookup[t];a,b=rim.T;side=np.stack([np.c_[a,b,lookup[b]],np.c_[a,lookup[b],lookup[a]]],1).reshape(-1,3);g=np.r_[g,side];lab=np.r_[labels,np.repeat(labels[np.flatnonzero(mask)[0]],len(side))]
 return q,g,np.r_[j,j[boundary]],np.r_[w,w[boundary]],color,lab,{'selectedFaces':int(mask.sum()),'rimEdges':len(rim),'interiorVertices':len(inside),'addedFaces':len(side),'addedVertices':len(boundary)}
