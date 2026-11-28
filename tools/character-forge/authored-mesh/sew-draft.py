"""Original flat geometric cut pieces. Each initial placement is an isometry; no shape fitting."""
import json,math,sys,time
from pathlib import Path
from collections import Counter
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);start=time.perf_counter();V=[];F=[];P={};S=[];flat={}
def add(name,xy,faces,place):
 ids=list(range(len(V),len(V)+len(xy)));V.extend([place(x,y) for x,y in xy]);F.extend([[ids[i] for i in f] for f in faces]);P[name]={'vertices':ids,'flat':xy,'faces':faces};flat.update({i:p for i,p in zip(ids,xy)});return ids
def rect(name,nx,ny,w,h,place,omit=lambda i,j:False):
 xy=[(w*i/nx,h*j/ny) for j in range(ny+1) for i in range(nx+1)];faces=[]
 for j in range(ny):
  for i in range(nx):
   if omit(i,j):continue
   a=j*(nx+1)+i;b=a+1;c=a+nx+1;d=c+1;faces.extend([(a,b,d),(a,d,c)])
 used=sorted(set(i for f in faces for i in f));mp={i:k for k,i in enumerate(used)};ids=add(name,[xy[i] for i in used],[[mp[i] for i in f] for f in faces],place);return {(i%(nx+1),i//(nx+1)):ids[k] for k,i in enumerate(used)}
def sew(name,a,b):
 assert len(a)==len(b)>1 and len(set(a))==len(a) and len(set(b))==len(b)
 def lengths(z):return [math.dist(V[x],V[y]) for x,y in zip(z,z[1:])]
 l=lengths(a);r=lengths(b);assert max(abs(x-y) for x,y in zip(l,r))<1e-8,(name,l,r);S.append({'name':name,'a':a,'b':b,'lengthM':sum(l)})
body={}
for name,z,depth in [('front',.19,3),('back',-.13,1)]:
 body[name]=rect(name,18,28,.45,.70,lambda x,y,z=z:(x-.225,.80+y,z),lambda i,j,depth=depth:6<=i<12 and j>=28-depth)
a,b=body['front'],body['back']
for side,i,sign in [('R',0,-1),('L',18,1)]:
 sew('side '+side,[a[i,j] for j in range(12,22)],[b[i,j] for j in range(12,22)])
 sl={}
 for name,z in [('front',.085),('back',-.065)]:
  def place(u,v,z=z,sign=sign):return (sign*(.245+.68*u+.7332121112*(v-.0875)),1.412-.7332121112*u+.68*(v-.0875),z)
  sl[name]=rect('sleeve '+side+' '+name,7,7,.175,.175,place)
  sew('armhole '+side+' '+name,[body[name][i,j] for j in range(21,29)],[sl[name][0,j] for j in range(8)])
 sf,sb=sl['front'],sl['back'];sew('sleeve upper '+side,[sf[i,7] for i in range(8)],[sb[i,7] for i in range(8)]);sew('sleeve underarm '+side,[sf[i,0] for i in range(8)],[sb[i,0] for i in range(8)])
 n=12;h=math.sqrt(.30**2-.10**2);xy=[];idx={};ff=[]
 for j in range(n+1):
  for k in range(j+1):idx[j,k]=len(xy);xy.append(((2*k-j)*.10/n,h*j/n))
 for j in range(n):
  for k in range(j+1):
   ff.append((idx[j,k],idx[j+1,k],idx[j+1,k+1]))
   if k<j:ff.append((idx[j,k],idx[j+1,k+1],idx[j,k+1]))
 ids=add('gore '+side,xy,ff,lambda x,y,sign=sign:(sign*.245,1.10-y,.03+x));sew('gore front '+side,[a[i,j] for j in range(12,-1,-1)],[ids[idx[j,j]] for j in range(n+1)]);sew('gore back '+side,[b[i,j] for j in range(12,-1,-1)],[ids[idx[j,0]] for j in range(n+1)])
for side,ii in [('R',range(7)),('L',range(12,19))]:sew('shoulder '+side,[a[i,28] for i in ii],[b[i,28] for i in ii])
e=Counter(tuple(sorted((f[i],f[(i+1)%3]))) for f in F for i in range(3));pairs=sorted(set(tuple(sorted((x,y))) for s in S for x,y in zip(s['a'],s['b'])));assert all(x!=y and (x,y) not in e for x,y in pairs)
for s in S:
 for z in [s['a'],s['b']]:assert all(e[tuple(sorted((x,y)))]==1 for x,y in zip(z,z[1:])),s['name']
assert max(abs(math.dist(V[a],V[b])-math.dist(flat[a],flat[b])) for a,b in e)<1e-8
parent=list(range(len(V)))
def find(i):
 while parent[i]!=i:i=parent[i]
 return i
for a,b in pairs:parent[find(b)]=find(a)
wf=[[find(i) for i in f] for f in F];assert all(len(set(f))==3 for f in wf);we=Counter(tuple(sorted((f[i],f[(i+1)%3]))) for f in wf for i in range(3));assert max(we.values())==2;bd=Counter(i for edge,c in we.items() if c==1 for i in edge);assert set(bd.values())=={2}
spec={'version':1,'units':'m','vertices':V,'faces':F,'panels':P,'seams':S,'sewingEdges':pairs,'initialPlacement':'isometric planar rigid transforms only','historicalDesign':'straight sleeve armhole alternative, separate two lower side gores, cut neck, paired front/back sleeve pieces; northern European inspired original work tunic','gate':{'maxSeamGapM':.003,'maxEdgeRatio':1.6,'p95EdgeRatio':1.15,'panelAreaRatioRange':[.85,1.15]},'weldTopology':{'vertices':len(set(map(find,range(len(V))))),'boundaryEdges':sum(x==1 for x in we.values()),'linedTriangles':2*len(F)+2*sum(x==1 for x in we.values())}}
(out/'sew-draft.json').write_text(json.dumps(spec,separators=(',',':'),allow_nan=False));(out/'draft-timing.json').write_text(json.dumps({'executionSeconds':time.perf_counter()-start,'manualVertexEdits':0,'attempts':1,'excludes':'design and development time'}));print('panels',len(P),'verts',len(V),'triangles',len(F),'sewing edges',len(pairs),'seam lengths',[(s['name'],s['lengthM']) for s in S])
from xml.etree.ElementTree import Element,SubElement,ElementTree
svg=Element('svg',xmlns='http://www.w3.org/2000/svg',viewBox='0 0 1600 1600');SubElement(svg,'rect',width='1600',height='1600',fill='#f9f4e8')
for k,(name,p) in enumerate(P.items()):
 x0=40+(k%3)*530;y0=60+(k//3)*525;label=SubElement(svg,'text',x=str(x0),y=str(y0-15),fill='#343830',**{'font-size':'18'});label.text=name
 for f in p['faces']:
  xy=[p['flat'][i] for i in f];SubElement(svg,'polygon',points=' '.join(f'{x0+600*x:.2f},{y0+600*y:.2f}' for x,y in xy),fill='#dcd4b9',stroke='#989176',**{'stroke-width':'.45'})
ElementTree(svg).write(out/'sew-draft.svg',encoding='unicode')
