"""Attempt B: original integral-sleeve pattern, exact coincident preassembly, no stretching."""
import json,math,sys,time
from pathlib import Path
from collections import Counter,defaultdict
import numpy as np
from scipy.spatial import Delaunay
from shapely.geometry import Polygon,Point
import shapely
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);start=time.perf_counter()
# In metres. Mirrored T-cut short sleeves, sloping shoulder, flared skirt.
right=np.array([[0,.80],[.245,.80],[.218,1.04],[.218,1.233],[.355,1.105],[.413,1.272],[.233,1.492],[.096,1.506]])
outline=np.r_[right,np.array([[-x,y] for x,y in right[:0:-1]])]
poly=Polygon(outline);assert poly.is_valid and poly.area>0
points=[];chains=[];step=.035
for a,b in zip(outline,np.roll(outline,-1,axis=0)):
 n=max(1,int(np.ceil(np.linalg.norm(b-a)/step)));ids=[]
 for i in range(n):ids.append(len(points));points.append(a+(b-a)*i/n)
 chains.append(ids)
for k,c in enumerate(chains):c.append(chains[(k+1)%len(chains)][0])
for x in np.arange(-.4,.41,step):
 for y in np.arange(.81,1.51,step):
  p=Point(x,y)
  if poly.contains(p) and poly.boundary.distance(p)>.009:points.append([x,y])
xy=np.array(points);f=Delaunay(xy).simplices;tri=shapely.polygons(xy[f]);f=f[shapely.covers(poly.buffer(1e-10),tri)&(shapely.area(tri)>1e-12)];assert abs(shapely.area(shapely.polygons(xy[f])).sum()-poly.area)<1e-9
edges=Counter(tuple(sorted((int(a),int(b)))) for t in f for a,b in zip(t,np.roll(t,-1)));assert all(edges[tuple(sorted((a,b)))]==1 for c in chains for a,b in zip(c,c[1:]));assert set(np.unique(f))==set(range(len(xy)))
V=[];F=[];P={};S=[];flat={};zfront=.183;zback=-.107
def add(name,coords,faces,placed):
 ids=list(range(len(V),len(V)+len(coords)));V.extend(np.asarray(placed).tolist());F.extend([[ids[i] for i in t] for t in faces]);P[name]={'vertices':ids,'flat':np.asarray(coords).tolist(),'faces':np.asarray(faces).tolist()};flat.update(zip(ids,coords));return np.array(ids)
front=add('front integral sleeves',xy,f,np.c_[xy,np.full(len(xy),zfront)]);back=add('back integral sleeves',xy,f[:,::-1],np.c_[xy,np.full(len(xy),zback)])
def sew(name,a,b):
 a=np.asarray(a);b=np.asarray(b);assert len(a)==len(b)>1;assert np.max(np.linalg.norm(np.array(V)[a]-np.array(V)[b],axis=1))<1e-9
 S.append({'name':name,'a':a.tolist(),'b':b.tolist(),'lengthM':float(np.linalg.norm(np.diff(np.array(V)[a],axis=0),axis=1).sum())})
# Developable strips; folds at outline corners preserve dimensions. Four openings.
for name,cids in [('side and underarm L',[1,2,3]),('shoulder L',[5,6]),('shoulder R',[8,9]),('side and underarm R',[11,12,13])]:
 ids=np.concatenate([chains[k][:-1] for k in cids]+[chains[cids[-1]][-1:]]);path=xy[ids];arclen=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))];nz=9;z=np.linspace(zfront,zback,nz+1);cols=nz+1;flatxy=np.array([[a,zfront-k] for a in arclen for k in z]);pos=np.array([[x,y,k] for x,y in path for k in z]);ff=[]
 for i in range(len(path)-1):
  for j in range(nz):
   a=i*cols+j;b=a+1;c=a+cols;d=c+1;ff.extend([[a,b,d],[a,d,c]])
 vv=add(name,flatxy,ff,pos).reshape(len(path),cols);sew(name+' front',front[ids],vv[:,0]);sew(name+' back',back[ids],vv[:,-1])
V=np.array(V);F=np.array(F);E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],axis=1),axis=0);flat=np.array([flat[i] for i in range(len(V))]);l=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1);r=np.linalg.norm(flat[E[:,0]]-flat[E[:,1]],axis=1);assert np.max(abs(l-r))<1e-9
# No forced spatial weld: explicit panel boundary pairs only, all coincide exactly.
pairs=sorted({tuple(sorted((a,b))) for s in S for a,b in zip(s['a'],s['b'])});parent=list(range(len(V)))
def find(i):
 while parent[i]!=i:i=parent[i]
 return i
for a,b in pairs:parent[find(b)]=find(a)
roots=sorted(set(map(find,range(len(V)))));mp={k:i for i,k in enumerate(roots)};ids=np.array([mp[find(i)] for i in range(len(V))]);Q=V[roots];G=ids[F];assert np.max(abs(Q[ids]-V))<1e-9 and all(len(set(t))==3 for t in G)
import trimesh
m=trimesh.Trimesh(Q,G,process=False);m.fix_normals();G=m.faces;assert m.is_winding_consistent and m.body_count==1
frontfaces=np.all(Q[G][:,:,2]>zfront-1e-9,axis=1)
if np.mean(np.cross(Q[G[:,1]]-Q[G[:,0]],Q[G[:,2]]-Q[G[:,0]])[frontfaces,2])<0:G=G[:,::-1]
ee=Counter(tuple(sorted((int(a),int(b)))) for t in G for a,b in zip(t,np.roll(t,-1)));assert max(ee.values())==2;bd=Counter(i for e,c in ee.items() if c==1 for i in e);assert set(bd.values())=={2};graph=defaultdict(list)
for (a,b),n in ee.items():
 if n==1:graph[a].append(b);graph[b].append(a)
seen=set();loops=[]
for i in graph:
 if i in seen:continue
 todo=[i];component=[]
 while todo:
  j=todo.pop()
  if j in seen:continue
  seen.add(j);component.append(j);todo.extend(graph[j])
 loops.append(component)
assert len(loops)==4
doc={'version':1,'units':'m','vertices':V.tolist(),'faces':F.tolist(),'panels':P,'seams':S,'sewingEdges':pairs,'initialPlacement':'flat T-cut pieces plus developable side and shoulder strips; coincident seam vertices only','assembledVertices':Q.tolist(),'assembledFaces':G.tolist(),'panelToAssembled':ids.tolist(),'boundaryLoops':[{'vertices':len(x),'centroid':Q[x].mean(0).tolist()} for x in loops],'maxInitialEdgeDifferenceMm':float(np.max(abs(l-r))*1000),'weldTopology':{'vertices':len(Q),'boundaryEdges':len(bd),'linedTriangles':2*len(F)+2*len(bd)},'gate':{'maxSeamGapM':.003,'maxEdgeRatio':1.6,'p95EdgeRatio':1.15,'panelAreaRatioRange':[.85,1.15]},'historicalDesign':'integral short sleeves, flared hem, separate side/underarm and shoulder strips; original historical-inspired study, not reconstruction of a specific surviving garment'}
(out/'sew-draft.json').write_text(json.dumps(doc,separators=(',',':'),allow_nan=False));(out/'draft-timing.json').write_text(json.dumps({'seconds':time.perf_counter()-start,'excludes':'design/development time'}));print('panels',len(P),'seams',len(S),'vertices',len(V),'assembled',len(Q),'faces',len(G),'loops',len(loops),'lined',doc['weldTopology']['linedTriangles'],'isometry mm',doc['maxInitialEdgeDifferenceMm'])
from xml.etree.ElementTree import Element,SubElement,ElementTree
svg=Element('svg',xmlns='http://www.w3.org/2000/svg',viewBox='0 0 1550 1500');SubElement(svg,'rect',width='1550',height='1500',fill='#faf6ed')
for k,(name,p) in enumerate(P.items()):
 x0=50+(k%2)*750;y0=65+(k//2)*470;label=SubElement(svg,'text',x=str(x0),y=str(y0-16),fill='#333',**{'font-size':'18'});label.text=name
 q=np.array(p['flat']);q-=q.min(0);q[:,1]=q[:,1].max()-q[:,1]
 for t in p['faces']:SubElement(svg,'polygon',points=' '.join(f'{x0+520*x:.2f},{y0+520*y:.2f}' for x,y in q[t]),fill='#d8d0b8',stroke='#8a806b',**{'stroke-width':'.45'})
ElementTree(svg).write(out/'sew-draft.svg',encoding='unicode')
