"""Bounded independent garment panels from anatomical sections, not a fitted costume."""
import json,sys
from pathlib import Path
import numpy as np,trimesh
from PIL import Image,ImageDraw,ImageFont
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parent/'authored-mesh'))
from audit import render
src,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
m=json.loads((src/'makehuman-base.json').read_text());b=m['parts'][0];v=np.array(b['positions']).reshape(-1,3);f=np.array(b['indices']).reshape(-1,3);mesh=trimesh.Trimesh(v,f,process=False);J={j['name']:np.array(j['position']) for j in m['joints']}
colors={'wool':[.25,.09,.15],'linen':[.64,.54,.38],'leather':[.33,.15,.065],'metal':[.55,.57,.58],'skin':[.61,.36,.24]};period={'wool':.10,'linen':.08,'leather':.12,'metal':.18,'skin':.10}
parts=[];receipt=[]
def norm(q):return q/np.maximum(np.linalg.norm(q,axis=-1,keepdims=True),1e-12)
def make(name,kind,xyz,uv,faces):
 xyz=np.array(xyz);faces=np.array(faces,int);uv=np.array(uv);normals=trimesh.Trimesh(xyz,faces,process=False).vertex_normals.copy();n=len(xyz);assert np.isfinite(normals).all() and np.all(np.linalg.norm(normals,axis=1)>.9)
 return {'name':name,'component':'study','binding':0,'color':[1,1,1],'material':{'kind':kind},'positions':xyz.ravel().tolist(),'normals':normals.ravel().tolist(),'texcoords':uv.ravel().tolist(),'indices':faces.ravel().tolist(),'joints':[0,0,0,0]*n,'weights':[1,0,0,0]*n}
def grid(name,kind,fn,W,H,nu=32,nv=32,mirror=False):
 xyz=[];uv=[];faces=[]
 for j in range(nv+1):
  for i in range(nu+1):
   u=i/nu;t=j/nv;xyz.append(fn(u,t))
 Q=np.array(xyz).reshape(nv+1,nu+1,3);U=np.c_[np.zeros(nv+1),np.cumsum(np.linalg.norm(np.diff(Q,axis=1),axis=2),axis=1)];V=np.r_[np.zeros((1,nu+1)),np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=2),axis=0)];uv=np.stack([(-U if mirror else U)/period[kind],V/period[kind]],axis=-1).reshape(-1,2)
 for j in range(nv):
  for i in range(nu):a=j*(nu+1)+i;b=a+1;c=a+nu+1;d=c+1;faces.extend([[a,b,d],[a,d,c]])
 return make(name,kind,xyz,uv,faces)
def section(center,axis,a,b,limit):
 lines=trimesh.intersections.mesh_plane(mesh,axis,center);p=lines.reshape(-1,3)-center;x=p@a;y=p@b;r=np.hypot(x,y);keep=(r<limit)&(r>.005);assert keep.sum()>16,(center,keep.sum());theta=np.arctan2(y[keep],x[keep]);r=r[keep];order=np.argsort(theta);return theta[order],r[order]
def shell(name,kind,centers,axis,clearance,thickness,limit,fold):
 axis=norm(axis);a=norm(np.cross(axis,[0,0,1]));b=np.cross(axis,a);nu=48;angles=np.linspace(-np.pi,np.pi,nu+1);rows=[];raw=[]
 for k,c in enumerate(centers):
  theta,r=section(c,axis,a,b,limit);radii=np.interp(angles,theta,r,period=2*np.pi);raw.append(radii.copy());radii+=clearance+fold*np.cos(5*angles+.2*k)**2;rows.append(c+radii[:,None]*(np.cos(angles)[:,None]*a+np.sin(angles)[:,None]*b))
 rows=np.array(rows);rad=norm(rows-np.array(centers)[:,None,:]);inner=rows-thickness*rad
 xyz=[];uv=[];faces=[];seams=[];L=np.linalg.norm(centers[-1]-centers[0]);W=2*np.pi*np.mean(raw);W=max(1,round(W/period[kind]))*period[kind]
 def append(R,reverse,width,height):
  start=len(xyz);nr,nc=R.shape[:2];seams.extend([(start+j*nc,start+j*nc+nc-1) for j in range(nr)]);xyz.extend(R.reshape(-1,3));uv.extend([(i/(nc-1)*width/period[kind],j/(nr-1)*height/period[kind]) for j in range(nr) for i in range(nc)])
  for j in range(nr-1):
   for i in range(nc-1):
    a0=start+j*nc+i;b0=a0+1;c0=a0+nc;d0=c0+1;ts=[[a0,b0,d0],[a0,d0,c0]];faces.extend([t[::-1] if reverse else t for t in ts])
 append(rows,False,W,L);append(inner,True,W,L);append(np.stack([inner[0],rows[0]]),False,W,thickness);append(np.stack([rows[-1],inner[-1]]),False,W,thickness)
 p=make(name,kind,xyz,uv,faces);N=np.array(p['normals']).reshape(-1,3);V0=np.array(p['positions']).reshape(-1,3);U0=np.array(p['texcoords']).reshape(-1,2);assert all(np.linalg.norm(V0[i]-V0[j])<1e-8 and np.allclose(U0[j]-U0[i],np.round(U0[j]-U0[i]),atol=1e-8) for i,j in seams)
 for i,j in seams:N[i]=N[j]=norm(N[i]+N[j])
 p['normals']=N.ravel().tolist();p['periodicSeams']=seams;receipt.append({'panel':name,'thicknessMm':thickness*1000,'nominalClearanceMm':clearance*1000,'uvRepeatM':period[kind],'sectionRadiusMinMaxM':[float(np.min(raw)),float(np.max(raw))],'scope':'bind-pose cross-section approximation, not collision or dynamic fit proof'});return p
u=J['upperarm01.L'];el=J['lowerarm01.L'];d=norm(el-u)
parts.append(shell('sleeve','wool',np.array([u+t*d for t in np.linspace(.09,.23,18)]),d,.012,.004,.115,.004))
parts.append(shell('collar','linen',np.array([[0,y,.025] for y in np.linspace(1.477,1.52,8)]),np.array([0,1,0]),.008,.003,.105,.001))
parts.append(shell('hem','wool',np.array([[0,y,-.025] for y in np.linspace(.89,1.005,16)]),np.array([0,1,0]),.025,.005,.31,.009))
swatches=[]
swatches.append(grid('wool folds','wool',lambda u,t:[(u-.5)*.32-.78,(t-.5)*.35,.035*np.sin(2*np.pi*(2.1*u+.15*t))+.012*np.sin(2*np.pi*(4*u-.2*t))],.32,.35))
swatches.append(grid('linen drape','linen',lambda u,t:[(u-.5)*.32-.39,(t-.5)*.35,.023*np.sin(2*np.pi*(u+.25*t))+.017*np.sin(np.pi*t)],.32,.35))
swatches.append(grid('leather rolled edge','leather',lambda u,t:[(u-.5)*.30,(t-.5)*.35,.025*np.cos(np.pi*(u-.5))+.006*np.exp(-((u-.06)/.035)**2)+.006*np.exp(-((u-.94)/.035)**2)],.30,.35))
swatches.append(grid('metal curved plate','metal',lambda u,t:[(u-.5)*.32+.39,(t-.5)*.35,.055*np.cos(np.pi*(u-.5))+.01*np.cos(2*np.pi*t)],.32,.35,mirror=True))
# Only outward-facing anatomical surface: reject the folded planar UV of initial trial.
c0=J['lowerarm01.L'];c1=J['wrist.L'];axis=norm(c1-c0);a=norm(np.cross(axis,[0,0,1]));baxis=np.cross(axis,a);r=v-c0;long=r@axis;lat=r@a;depth=r@baxis;mask=(long>.02)&(long<.19)&(depth>.008)&(np.hypot(lat,depth)<.095);tri=f[mask[f].all(1)];normals=norm(np.cross(v[tri[:,1]]-v[tri[:,0]],v[tri[:,2]]-v[tri[:,0]]));tri=tri[normals@baxis>.25];used=np.unique(tri);mp=np.full(len(v),-1);mp[used]=np.arange(len(used));xyz=np.c_[-lat[used],long[used]-.10,depth[used]];xyz[:,0]+=.78;uv=np.c_[-lat[used]/period['skin'],long[used]/period['skin']];swatches.append(make('skin anatomical forearm','skin',xyz,uv,mp[tri]))
(out/'garment-parts.json').write_text(json.dumps(parts,separators=(',',':')));(out/'material-parts.json').write_text(json.dumps(swatches,separators=(',',':')));(out/'garment-receipt.json').write_text(json.dumps(receipt,indent=2))
def study_data(pp,body=False):
 P=[]
 if body:P.append(('guide',v,f,None,None,np.full_like(v,.48),0))
 for p in pp:
  q=np.array(p['positions']).reshape(-1,3);F=np.array(p['indices']).reshape(-1,3);P.append((p['name'],q,F,None,None,np.tile(colors[p['material']['kind']],(len(q),1)),0))
 return P,lambda *_:(None,None,np.zeros((1,3)),{0:np.eye(4)})
font=ImageFont.load_default(size=19)
def sheet(rows,name,N=512):
 im=Image.new('RGB',(len(rows[0][1])*N,len(rows)*(N+32)),(245,243,237));dr=ImageDraw.Draw(im)
 for i,(s,imgs) in enumerate(rows):
  dr.text((10,i*(N+32)+5),s,font=font,fill=(20,20,20))
  for j,img in enumerate(imgs):im.paste(img,(j*N,i*(N+32)+32))
 im.save(out/name)
sheet([('Independent panels on unchanged anatomy (bind pose)',[render(study_data(parts,True),'rest',0,t,N=512,height=1.05,center=(0,1.19,0)) for t in [0,.62,np.pi/2,np.pi]]),('Isolated panels, edges and shell thickness',[render(study_data(parts),'rest',0,t,N=512,height=1.05,center=(0,1.19,0)) for t in [0,.62,np.pi/2,np.pi]])],'garment-study.png')
sheet([('Metric material geometry, neutral geometry preview (not PBR)',[render(study_data([p]),'rest',0,.4,N=384,height=.42,center=(x,0,0)) for p,x in zip(swatches,[-.78,-.39,0,.39,.78])])],'material-geometry.png',384)
print(receipt)
