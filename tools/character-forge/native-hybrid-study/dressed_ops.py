"""Open authored indexed surface operations. No character-specific recipe or Core mutation."""
import numpy as np
from collections import defaultdict
TAU=2*np.pi
def mix(a,b,t):return (1-t)*np.asarray(a)+t*np.asarray(b)
def weights(a,b=None,t=0):return {a:1} if b is None or t<=0 else {b:1} if t>=1 else {a:1-t,b:t}
def wm(a,b,t):return {j:(1-t)*a.get(j,0)+t*b.get(j,0) for j in a.keys()|b.keys()}
def unit(v):return v/np.linalg.norm(v)
def boundary(f):
 e,c=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0,return_counts=True);adj=defaultdict(list)
 for a,b in e[c==1]:adj[int(a)].append(int(b));adj[int(b)].append(int(a))
 assert all(len(v)==2 for v in adj.values());seen=set();loops=[]
 for a in sorted(adj):
  if a in seen:continue
  loop=[a];prev=a;k=adj[a][0]
  while k!=a:
   assert k not in seen and k not in loop;loop.append(k);n=next(q for q in adj[k] if q!=prev);prev,k=k,n
  seen.update(loop);loops.append(loop)
 return loops

class Surface:
 def __init__(self):
  self.P=[];self.F=[];self.W=[];self.C=[];self.regions=[]
 def vertex(self,p,w,c):
  self.P.append(np.asarray(p,float));self.W.append(w);self.C.append(np.asarray(c,float));return len(self.P)-1
 def face(self,a,b,c,region):
  self.F.append([a,b,c]);self.regions.append(region)
 def strip(self,a,b,region):
  assert len(a)==len(b)
  for i in range(len(a)):
   n=(i+1)%len(a);self.face(a[i],a[n],b[n],region);self.face(a[i],b[n],b[i],region)
 def close(self,a,point,w,c,region):
  k=self.vertex(point,w,c)
  for i in range(len(a)):self.face(a[i],a[(i+1)%len(a)],k,region)
 def align(self,a,b):
  av=np.array([self.P[i] for i in a]);bv=np.array([self.P[i] for i in b]);assert len(a)==len(b);best=None
  for seq in [b,b[::-1]]:
   for k in range(len(b)):
    q=seq[k:]+seq[:k];d=np.sum((av-np.array([self.P[i] for i in q]))**2)
    if best is None or d<best[0]:best=(d,q)
  return best[1]
 def join(self,a,b,region):
  # Unequal-count zipper: preserve original boundary ordering; choose offset and winding via nearest matching projected directions.
  aa=np.array([self.P[i] for i in a]);bb=np.array([self.P[i] for i in b]);ca=aa.mean(0);cb=bb.mean(0);aa-=ca;bb-=cb;aa/=np.linalg.norm(aa,axis=1)[:,None];bb/=np.linalg.norm(bb,axis=1)[:,None];best=None
  for seq in [b,b[::-1]]:
   for k in range(len(b)):
    q=seq[k:]+seq[:k];vv=np.array([self.P[i] for i in q])-cb;vv/=np.linalg.norm(vv,axis=1)[:,None];cost=np.sum((aa-vv[np.round(np.arange(len(a))*len(b)/len(a)).astype(int)%len(b)])**2)
    if best is None or cost<best[0]:best=(cost,q)
  b=best[1];i=j=0;n=len(a);m=len(b)
  while i<n or j<m:
   if j==m or (i<n and (i+1)/n<=(j+1)/m):self.face(a[i%n],a[(i+1)%n],b[j%m],region);i+=1
   else:self.face(a[i%n],b[(j+1)%m],b[j%m],region);j+=1
 
 def ring_at(self,c,d,rx,rz,n,w,col,phase=0,fold=0):
  d=unit(d);u=np.array([1.,0,0]) if abs(d[0])<.9 else np.array([0.,0,1.]);u=unit(u-d*(u@d));v=unit(np.cross(u,d));q=[]
  for k in range(n):
   a=k*TAU/n+phase;fl=fold*np.cos(5*a+.8*c[1]);q.append(self.vertex(c+u*(rx+fl)*np.cos(a)+v*(rz+fl)*np.sin(a),w,np.clip(col*(1+.06*np.cos(5*a)+.035*np.cos(13*a+8*c[1])),0,1)))
  return q
