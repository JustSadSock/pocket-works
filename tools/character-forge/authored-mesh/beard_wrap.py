"""Original radial jaw-wrap beard with two independent moustache patches, head rigid."""
from motion_cut import *
import trimesh
from time import perf_counter
start=perf_counter();base=json.loads(Path(sys.argv[6]).read_text());parts={p['name']:p for p in base['parts']};old=parts['beard'];locator=vtk.vtkOBBTree();locator.SetDataSet(poly(B,BF));locator.BuildLocator()
def surface(theta,y):
 o=np.array([0.,y,.06]);d=np.array([np.sin(theta),0,np.cos(theta)]);points=vtk.vtkPoints();ids=vtk.vtkIdList();locator.IntersectWithLine(o,o+.3*d,points,ids);hit=np.array([points.GetPoint(i) for i in range(points.GetNumberOfPoints())]);assert len(hit),(theta,y);r=np.max((hit-o)@d);return o+r*d,d
patches=[]
def patch(name,rows,cols,coords,relief):
 vv=[];ii=[];tint=[];dirs=[]
 for i in range(rows):
  a=i/(rows-1)
  for j in range(cols):
   u=2*j/(cols-1)-1;theta,y=coords(u,a);q,d=surface(theta,y);h,th,shade=relief(u,a);vv.append(q+d*h);ii.append(q+d*(h-th));dirs.append(d);tint.append(shade)
 n=len(vv);v=np.r_[vv,ii];f=[]
 for i in range(rows-1):
  for j in range(cols-1):
   a=i*cols+j;b=a+1;c=a+cols;d=c+1;f.extend([[a,b,d],[a,d,c]])
 f=np.array(f);q=np.array(vv)[f];nrm=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);sg=np.mean(np.sum(nrm*np.array(dirs)[f].mean(1),axis=1));assert abs(sg)>1e-10
 if sg<0:f=f[:,::-1]
 rim=[]
 for a,b in boundaries(f):rim.extend([[b,a,a+n],[b,a+n,b+n]])
 f=np.r_[f,f[:,::-1]+n,np.array(rim)];m=trimesh.Trimesh(v,f,process=False);m.fix_normals();assert m.is_watertight and m.is_winding_consistent and m.volume>0
 c=np.clip(np.array(tint)[:,None]*[1.08,.95,.83],0,1);patches.append((name,v,m.faces,np.r_[c,c],n))
def jaw(u,a):
 e=abs(u);theta=1.40*u;lower=1.531+.029*e**1.65;upper=1.555+.041*e**1.8;rounding=.003*e**6;lower+=rounding;upper-=rounding;y=lower+(upper-lower)*a+.0008*np.sin(9*np.pi*u+1.6*a)*np.sin(np.pi*a/2)*(1-e**4);return theta,y
def jaw_relief(u,a):
 fade=(np.sin(np.pi*a)*max(0,1-u*u))**.65;lock=(.5+.5*np.cos(9*np.pi*u+2*a+1.3*np.sin(4*a)))**2;h=.004+.0036*fade+.0013*fade*lock;return h,.0012+.0004*fade,.84+.09*lock+.03*np.cos(17*np.pi*u-5*a)
patch('jaw',15,29,jaw,jaw_relief)
for side in [-1,1]:
 def lip(u,a,side=side):
  t=(u+1)/2;theta=side*(.07+.31*t);w=.0034*(.35+.65*np.sin(np.pi*t)**.7);center=1.580-.006*t+.0015*np.sin(np.pi*t);return theta,center+(2*a-1)*w
 def lip_relief(u,a):
  fade=(np.sin(np.pi*a)*max(0,1-u*u))**.65;return .0032+.0017*fade,.0009+.0002*fade,.86+.09*np.cos(8*np.pi*u+2*a)**2
 patch('moustache '+str(side),7,11,lip,lip_relief)
# All outer vertices first, then all inner vertices, preserving paired geometry contract.
outer=np.concatenate([v[:n] for _,v,f,c,n in patches]);inner=np.concatenate([v[n:] for _,v,f,c,n in patches]);n=len(outer);faces=[];off=0
for name,v,f,c,k in patches:
 ids=np.r_[np.arange(off,off+k),np.arange(n+off,n+off+k)];faces.append(ids[f]);off+=k
v=np.r_[outer,inner];f=np.concatenate(faces);color=np.r_[np.concatenate([c[:k] for _,v0,f0,c,k in patches]),np.concatenate([c[k:] for _,v0,f0,c,k in patches])];head=next(j['id'] for j in J if j['name']=='head');jj=np.tile([head,0,0,0,0,0,0,0],(len(v),1));ww=np.tile([1.,0,0,0,0,0,0,0],(len(v),1));p=make_part('beard',v,f,jj,ww,n,[.20,.125,.076],old['material'],{'construction':'radial full-anatomy jaw wrapping, closed tapered directional locks and two separately drafted moustache pieces','source':'MakeHuman original anatomy','components':[{'name':name,'outerVertices':k} for name,_,_,_,k in patches],'productionAdmission':False});p['layer']=4;p['component']='hair';p['vertexTint']=color.ravel().tolist()
(out/'beard-wrap-candidate.json').write_text(json.dumps(p,separators=(',',':'),allow_nan=False));parts['beard']=p;(out/'beard-wrap-document.json').write_text(json.dumps({**base,'parts':list(parts.values())},separators=(',',':'),allow_nan=False))
rows=audit(p,[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]);(out/'beard-wrap-control.json').write_text(json.dumps(rows,indent=2));print('triangles',len(f),'old',len(old['indices'])//3,'seconds',perf_counter()-start)
