"""One-off traveling cloth merchant. New author recipe; reused boundary and source-patch construction, not frozen mesh. Research only."""
import json,sys,math,time
from pathlib import Path
from collections import Counter,defaultdict
import numpy as np
import trimesh
from scipy.spatial.transform import Rotation as R
from scipy.spatial import cKDTree
start=time.perf_counter();src,control=_prepared_sources if '_prepared_sources' in globals() else (json.loads(Path(sys.argv[1]).read_text()),json.loads(Path(sys.argv[2]).read_text()));out=Path(sys.argv[3]);out.mkdir(parents=True,exist_ok=True);prepSeconds=time.perf_counter()-start;rigStart=time.perf_counter()
body=src['parts'][0];B=np.array(body['positions']).reshape(-1,3);BF=np.array(body['indices']).reshape(-1,3);oldj={j['name']:np.array(j['position']) for j in src['joints']};P=[];F=[];W=[];C=[];regions=[];J=[];parts=[]
# Linear color factors; textile palette chosen for small silhouette contrast.
wool=np.array([.235,.055,.032]);cape=np.array([.055,.14,.145]);cap=np.array([.16,.087,.038]);seam=np.array([.42,.24,.105]);belt=np.array([.060,.029,.014]);hose=np.array([.118,.134,.104]);boot=np.array([.075,.046,.026]);skin=np.array([.57,.36,.25]);linen=np.array([.56,.48,.34]);bronze=np.array([.49,.29,.07]);
def joint(name,parent,p,role,axis=[1,0,0],limit=90):
 i=len(J);p=np.array(p,dtype=float);J.append({'id':i,'name':name,'parent':parent,'position':p.tolist(),'local':(p-np.array(J[parent]['position'])).tolist() if parent>=0 else p.tolist(),'role':role,'axis':axis,'limitDegrees':limit});return i
hip=joint('pelvis',-1,[0,.925,0],'pelvis');chest=joint('chest',hip,[0,1.245,.018],'spine',limit=35);neck=joint('neck',chest,[0,1.425,.025],'neck',limit=45);head=joint('head',neck,oldj['head']+[0,-.048,0],'head',limit=45)
limbs={}
for side,s in [('L',1),('R',-1)]:
 a=np.array([s*.105,.925,0]);k=np.array([s*.105,.515,.075]);f=np.array([s*.105,.105,0]);u=joint(side+'-hip',hip,a,'leg.upper');l=joint(side+'-knee',u,k,'leg.lower',limit=125);foot=joint(side+'-foot',l,f,'foot',limit=50)
 sh=np.array([s*.205,1.359,.012]);el=np.array([s*.348,1.113,.015]);wr=np.array([s*.375,.895,.047]);arm=joint(side+'-shoulder',chest,sh,'arm.upper');fore=joint(side+'-elbow',arm,el,'arm.lower');hand=joint(side+'-hand',fore,wr,'hand',limit=35);limbs[side]=(a,k,f,u,l,foot,sh,el,wr,arm,fore,hand)
rigSeconds=time.perf_counter()-rigStart;geometryStart=time.perf_counter();N=32;TAU=2*np.pi

sys.path.insert(0,str(Path(__file__).resolve().parent.parent/"native-hybrid-study"))
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/"dressed-finish"))
from surface_ops import smooth, paint
from patch_ops import extrude_patch
from dressed_ops import Surface, mix, weights, wm, boundary, unit
from eye_socket import socket_patch
surface=Surface();P,F,W,C,regions=surface.P,surface.F,surface.W,surface.C,surface.regions
vertex,face,strip,close,align,join,ring_at=surface.vertex,surface.face,surface.strip,surface.close,surface.align,surface.join,surface.ring_at
# New traveling coat: wide belly, low sash, blue-green shoulder mantle,
# wine-red heavy wool, broad hem. Stations are authored in metres.
levels=[(.748,.277,.211,.062,wool*.68,0),(.775,.273,.207,.052,wool,0),(.855,.249,.177,.025,wool,0),(.913,.224,.148,.025,wool,0),(.937,.220,.152,.033,wool,0),(.970,.222,.159,.037,wool,0),(.990,.223,.163,.038,belt,0),(1.016,.220,.162,.040,belt,0),(1.027,.219,.159,.042,wool,0),(1.08,.218,.153,.046,wool,.13),(1.14,.217,.147,.039,wool,.35),(1.20,.217,.139,.029,cape,.65),(1.245,.220,.137,.025,cape,1),(1.285,.221,.135,.023,cape,1),(1.325,.218,.125,.019,cape,1),(1.365,.205,.110,.015,cape,1),(1.392,.174,.096,.017,cape,1),(1.411,.119,.075,.020,cape,1),(1.427,.078,.055,.027,linen,.85),(1.438,.065,.050,.029,linen,.55),(1.447,.056,.047,.036,skin,.2),(1.456,.055,.048,.039,skin,0)]
rings=[]
for i,(y,rx,rz,cz,col,t) in enumerate(levels):
 ring=[]
 for k in range(N):
  a=k*TAU/N;fold=(.0045*np.cos(6*a+.5)*np.clip((.99-y)/.20,0,1) if .748<=y<.99 else .0027*np.cos(8*a+3*y) if 1.027<y<1.43 else 0);x=(rx+fold)*np.cos(a);z=cz+(rz+fold)*np.sin(a);color=col.copy();color*=1+.07*np.cos(8*a+.9*y)+.04*np.cos(19*a+12*y)
  # Folded lapels and diagonal document satchel strap. No apron.
  if .748<=y<1.20 and np.sin(a)>.75:
   color=seam if abs(x)<.014 else wool*(1+.12*np.cos(9*a+5*y))
  if .990<=y<=1.016 and np.sin(a)>.95:color=bronze if abs(x)<.035 else belt
  if 1.16<=y<=1.43 and np.sin(a)>.55 and abs(x)<.055+.09*(1.43-y):color=linen*.72
  if .94<y<1.39 and np.sin(a)>.55 and abs(x-(.31*(y-1.17)))<.032:
   color=belt;z+=.006
  w=weights(hip,chest,t) if i<18 else weights(chest,neck,1-t);ring.append(vertex([x,y,z],w,np.clip(color,0,1)))
 rings.append(ring)
for i in range(len(rings)-1):
 for k in range(N):
  # Six columns across each shoulder, four rows. Exactly remove actual cells before branching.
  if 12<=i<16 and (k in [29,30,31,0,1,2] or 13<=k<19):continue
  n=(k+1)%N;face(rings[i][k],rings[i][n],rings[i+1][n],'trunk');face(rings[i][k],rings[i+1][n],rings[i+1][k],'trunk')
loops=boundary(np.array(F));assert len(loops)==4;side_loops={}
for loop in loops:
 c=np.mean([P[i] for i in loop],0)
 if c[1]>1.45:top=loop
 elif c[1]<.76:bottom=loop
 else:side_loops['L' if c[0]>0 else 'R']=loop
assert len(side_loops)==2 and set(top)==set(rings[-1]) and set(bottom)==set(rings[0])
# Sleeve branches: shared armhole boundary, longitudinal authored joint weights.
for side,sign in [('L',1),('R',-1)]:
 a,k,f,up,low,foot,sh,el,wr,arm,fore,hand=limbs[side];hole=side_loops[side];n=len(hole);d=el-sh;prev=hole
 stations=[(np.array([sign*.260,1.327,.012]),np.array([sign*1.,0,0]),.078,.077,weights(chest,arm,.40),cape,.003),(np.array([sign*.302,1.254,.015]),d,.075,.067,weights(chest,arm,.85),cape,.004),(mix(sh,el,.76),d,.070,.060,weights(arm),wool,.004),(mix(sh,el,.86),d,.054,.046,weights(arm,fore,.20),wool,.003),(el,wr-sh,.052,.046,weights(arm,fore,.50),wool,.004),(mix(el,wr,.18),wr-el,.050,.043,weights(arm,fore,.80),wool,.004),(mix(el,wr,.4),wr-el,.046,.038,weights(fore),wool,.003),(mix(el,wr,.70),wr-el,.039,.032,weights(fore),wool,.002),(mix(el,wr,.9),wr-el,.033,.027,weights(fore,hand,.1),wool,.0015),(wr,wr-el,.034,.028,weights(hand),linen*.85,0)]
 for c,d,rx,rz,w,col,fl in stations:
  q=ring_at(c,d,rx,rz,n,w,col,fold=fl);q=align(prev,q);strip(prev,q,'sleeve '+side);prev=q
 # Exact source hand patch; rigid orientation change to align palm's longitudinal axis with forearm.
 oldw=oldj['wrist.'+side];oldaxis=unit(oldj['finger3-1.'+side]-oldw);target=unit(wr-el);mask=((B-oldw)@oldaxis>=-.005)&(B[:,0]*sign>.36);f0=BF[mask[BF].all(1)];used=np.unique(f0);mapping={v:i for i,v in enumerate(used)};f0=np.array([[mapping[i] for i in t] for t in f0]);rotation=R.align_vectors([target],[oldaxis])[0];points=rotation.apply(B[used]-oldw)+wr+target*.018
 # Choose roll about palm axis so broad palm surface faces inward, not an arbitrary bend.
 across=rotation.apply(oldj['finger5-1.'+side]-oldj['finger2-1.'+side]);across=unit(across-target*(across@target));desired=unit(np.array([0.,0,1.])-target*target[2]);
 if across@desired<0:desired=-desired
 angle=math.atan2(target@np.cross(across,desired),across@desired);points=R.from_rotvec(target*angle).apply(points-wr)+wr
 ids=[vertex(v,weights(hand),skin) for v in points];bl=boundary(f0);assert len(bl)==1;handrim=[ids[i] for i in bl[0]];join(prev,handrim,'wrist '+side)
 for tri in f0:face(*(ids[i] for i in tri),'hand '+side)
# Branch pelvis bottom into two legs through one shared crotch seam.
# Authored return beneath flared skirt, not a normal-offset lining or a hidden body.
# The independent hip saddle is joined to the skirt hem by a swept open underside.
prev=rings[0]
for y,rx,rz,cz in [(.754,.255,.190,.062),(.770,.246,.181,.053),(.790,.237,.168,.043),(.820,.225,.155,.025),(.840,.212,.143,.012),(.855,.200,.130,.005),(.855,.190,.118,.002)]:
 q=[vertex([rx*np.cos(k*TAU/N),y,cz+rz*np.sin(k*TAU/N)],weights(hip),wool*.40) for k in range(N)];strip(prev,q,'skirt return');prev=q
base=prev;chain=[base[8]]
for j in range(1,8):
 t=j/8;chain.append(vertex([0,.855-.046*np.sin(np.pi*t),.118*(1-2*t)],weights(hip),hose*.92))
chain.append(base[24]);halves={'L':base[24:]+base[:9]+chain[1:-1],'R':base[8:25]+chain[-2:0:-1]};assert len(halves['L'])==len(halves['R'])==24
for side in ['L','R']:
 a,k,f,u,l,foot,*_=limbs[side];prev=halves[side];n=len(prev)
 # New articulated bind: bent centerline, transported oriented cross-sections.
 # Joint stations explicitly bracket knee and ankle, not a C coefficient sweep.
 stations=[(.790,.091,.092,.004,weights(hip,u,.38),hose,.003),(.735,.081,.082,.002,weights(hip,u,.82),hose,.002),(.680,.071,.070,.002,weights(u),hose,.002),(.605,.058,.056,.003,weights(u,l,.08),hose,.002),(.566,.051,.046,.004,weights(u,l,.22),hose,.0015),(.515,.047,.043,.004,weights(u,l,.50),hose,.0015),(.464,.048,.044,.003,weights(u,l,.78),hose,.0015),(.414,.051,.047,0,weights(l),hose,.002),(.325,.045,.040,0,weights(l),hose,.001),(.235,.036,.033,0,weights(l),hose,.001),(.190,.041,.041,0,weights(l,foot,.15),boot,0),(.145,.038,.041,.002,weights(l,foot,.6),boot,0),(.103,.039,.048,.008,weights(foot),boot,0),(.066,.046,.075,.027,weights(foot),boot,0),(.025,.049,.091,.044,weights(foot),boot,0),(.010,.049,.091,.044,weights(foot),boot*.66,0),(.002,.045,.088,.044,weights(foot),boot*.59,0)]
 for y,rx,rz,cz,w,col,fold in stations:
  if y>=k[1]:z=k[2]*(a[1]-y)/(a[1]-k[1])
  else:z=k[2]*np.clip((y-f[1])/(k[1]-f[1]),0,1)
  t=np.clip((.565-y)/.10,0,1);direction=mix(k-a,f-k,t) if y>.19 else np.array([0.,-1,0]);q=ring_at(np.array([a[0],y,z+cz]),direction,rx,rz,n,w,col,fold=fold);q=align(prev,q);strip(prev,q,'leg '+side);prev=q
 close(prev,[a[0],.002,.044],weights(foot),boot*.59,'sole '+side)
# Reuse unmodified head coordinates from CC0 MakeHuman, separate from old rejected garment.
f0=BF[(B[BF,1]>=1.515).all(1)];used=np.unique(f0);mp={v:i for i,v in enumerate(used)};f0=np.array([[mp[i] for i in t] for t in f0]);bl=boundary(f0);assert len(bl)==1;ids=[vertex(v-[0,.048,0],weights(head) if v[1]>=1.535 else weights(neck,head,np.clip((v[1]-1.515)/.020,0,1)),skin) for v in B[used]];join(rings[-1],[ids[i] for i in bl[0]],'collar');
for tri in f0:face(*(ids[i] for i in tri),'face')
# Compact only unused armhole interior vertices, then verify closed topology and correct winding.
v=np.array(P);f=np.array(F);keep=np.unique(f);mp=np.full(len(v),-1);mp[keep]=np.arange(len(keep));v=v[keep];f=mp[f];w0=[W[i] for i in keep];colors=np.array(C)[keep];m=trimesh.Trimesh(v,f,process=False);m.fix_normals();assert m.is_watertight and m.is_winding_consistent and m.body_count==1 and m.volume>0;f=m.faces

# Local socket reconstruction on actual exterior, both eyes. No exclusion of raw counts.
interfaces=[];reference={p['name']:p for p in control['parts']}
for side,iris_id in [('l',0),('r',1)]:
 eye=reference['helper-'+side+'-eye'];iv=reference['iris '+str(iris_id)];ev=np.array(eye['positions']).reshape(-1,3)-[0,.048,0];ef=np.array(eye['indices']).reshape(-1,3);ivv=np.array(iv['positions']).reshape(-1,3)-[0,.048,0]
 v,f,colors,keep,added,receipt=socket_patch(v,f,colors,ev,ef,ivv,eye['color'],skin)
 regions=[regions[i] for i in keep]+['eye interface '+side]*added;w0.extend([weights(head)]*(len(v)-len(w0)));interfaces.append(receipt)
keep=np.unique(f);mp=np.full(len(v),-1);mp[keep]=np.arange(len(keep));v=v[keep];f=mp[f];colors=colors[keep];w0=[w0[i] for i in keep];m=trimesh.Trimesh(v,f,process=False);m.fix_normals();assert m.is_watertight and m.body_count==1 and m.is_winding_consistent and m.volume>0;f=m.faces
(out/'eye-interface.json').write_text(json.dumps(interfaces,indent=2))

def part(name,v,f,ww,color,tint=None,component='body'):
 m=trimesh.Trimesh(v,f,process=False);js=[];ws=[]
 for w in ww:
  q=sorted([(j,float(x)) for j,x in w.items() if x>1e-9],key=lambda x:(-x[1],x[0]));s=sum(x for j,x in q);assert len(q)<=4 and s>0;js.extend([j for j,x in q]+[0]*(4-len(q)));ws.extend([x/s for j,x in q]+[0]*(4-len(q)))
 p={'name':name,'component':component,'color':list(color),'positions':v.ravel().tolist(),'normals':m.vertex_normals.ravel().tolist(),'indices':f.ravel().tolist(),'joints':js,'weights':ws,'binding':0,'material':{'roughness':.88,'metallic':0}}
 if tint is not None:p['vertexTint']=np.clip(tint,0,1).ravel().tolist()
 return p
# New face and felt bonnet on the continuous rigid head surface. No inherited scalp/beard.
rigid=np.array([set(w)=={head} for w in w0])
hy,hz,hx=v[:,1].copy(),v[:,2].copy(),v[:,0].copy()
cheek=rigid*smooth(1.49,1.54,hy)*(1-smooth(1.59,1.64,hy))
v[:,0]*=1+.16*cheek
v[:,2]+=.010*cheek*smooth(.015,.095,hz)
crown=rigid*smooth(1.615,1.642,hy)
brim=rigid*smooth(1.608,1.625,hy)*(1-smooth(1.645,1.675,hy))
v[:,0]*=1+.34*crown+.23*brim
v[:,2]+=(hz-.04)*(.29*crown+.20*brim)
v[:,1]+=.034*crown
colors=paint(colors,cap,crown)
colors=paint(colors,seam*.70,.72*brim)
moustache=rigid*smooth(1.528,1.542,hy)*(1-smooth(1.550,1.561,hy))*smooth(.090,.115,hz)*(1-smooth(.027,.048,abs(hx)))
colors=paint(colors,np.array([.12,.10,.075]),moustache)
primary=part('Merchant connected exterior',v,f,w0,[1,1,1],colors)
j=np.array(primary['joints']).reshape(-1,4);w=np.array(primary['weights']).reshape(-1,4)
cent=v[f].mean(1);lab=np.array(regions)
mask=(lab=='trunk')&(cent[:,0]>.025)&(cent[:,0]<.155)&(cent[:,1]>.865)&(cent[:,1]<.988)&(cent[:,2]>.105)
assert mask.sum()>=4
v,f,j,w,colors,lab,patch=extrude_patch(v,f,j,w,colors,lab,mask,np.array([.010,0,.032]),belt*.66,belt*1.7)
regions=lab.tolist()
m=trimesh.Trimesh(v,f,process=False)
assert m.is_watertight and m.is_winding_consistent and m.volume>0
primary.update(positions=v.ravel().tolist(),normals=m.vertex_normals.ravel().tolist(),indices=f.ravel().tolist(),joints=j.ravel().tolist(),weights=w.ravel().tolist(),vertexTint=np.clip(colors,0,1).ravel().tolist())
parts=[primary]
(out/'satchel-patch.json').write_text(json.dumps(patch,indent=2))
# Author a new compact gait, no changes to prior Cyclic49/IK v2. Flat sole, analytic sagittal two-bone IK.
geometrySeconds=time.perf_counter()-geometryStart;motionStart=time.perf_counter();stride=.50;duty=.62;duration=1.18;frames=[];offsets=[]
def qx(a):return [math.sin(a/2),0,0,math.cos(a/2)]
def qa(axis,a):return (np.array([*axis,0.])*math.sin(a/2)+np.array([0,0,0,math.cos(a/2)])).tolist()
for i in range(97):
 p=i/96;t=TAU*p;y=-.042+.004*(1-math.cos(2*t))/2;off=[0,y,stride*p];q=[[0,0,0,1] for _ in J];q[chest]=qa([0,1,0],.035*np.sin(t));q[head]=qa([0,1,0],-.02*np.sin(t));
 for side,o in [('L',0),('R',.5)]:
  a,k,f,u,l,foot,sh,el,wr,arm,fore,hand=limbs[side];local=(p+o)%1;stance=local<duty;u0=local/duty if stance else (local-duty)/(1-duty);z=stride*duty/2-stride*local if stance else -stride*duty/2+stride*duty*(3*u0*u0-2*u0**3);lift=0 if stance else .055*math.sin(math.pi*u0)**2;Y=a[1]+y-f[1]-lift;D=math.hypot(Y,z);L1=np.linalg.norm(k-a);L2=np.linalg.norm(f-k);assert abs(L1-L2)<D<L1+L2,(p,D);ang=math.atan2(z,Y)+math.acos(np.clip((L1**2+D**2-L2**2)/(2*L1*D),-1,1));kz=L1*math.sin(ang);ky=L1*math.cos(ang);lo=math.atan2(z-kz,Y-ky);alpha=math.atan2(k[2]-a[2],a[1]-k[1]);beta=math.atan2(f[2]-k[2],k[1]-f[1]);q[u]=qx(-ang+alpha);q[l]=qx(-lo+ang-alpha+beta);q[foot]=qx(lo-beta);q[arm]=qx(.17*math.cos(t+TAU*o));q[fore]=qx(-.025-.045*max(0,math.sin(t+TAU*o)))
 frames.append(q);offsets.append(off)
frames[-1]=frames[0];offsets[-1]=[0,offsets[0][1],stride]
model={'spec':{'version':2,'recipe':'agent-travelling-cloth-merchant','family':'humanoid','style':'historical-miniature','lod':'medium','seed':53,'morphology':{'height':1.70013,'build':1.25},'actions':['idle','walk'],'walkDuration':duration,'gaitStride':stride,'gaitDuty':duty,'groundY':.002,'budget':{'maxTriangles':35000,'maxJoints':192,'maxBytes':16000000},'provenance':[{'author':'MakeHuman community','license':'CC0-1.0','origin':'Pinned Forge original source head/hands'},{'author':'Pocket Works','license':'original authoring','origin':'Merchant-specific coat, head and satchel; common section and socket operations'}]},'joints':J,'parts':parts,'contacts':[{'joint':limbs[s][5],'role':'sole','local':[0,-.103,.044],'phase':o} for s,o in [('L',0),('R',.5)]],'sockets':[],'components':[{'name':'dressed human','family':'humanoid','root':0,'template':'merchant-specific articulated rig'}],'sampledWalk':{'rotations':frames,'offsets':offsets},'approval':'Research only; proposed dressed-surface contract, not P0 production admission'};model['statistics']={'triangleCount':sum(len(p['indices'])//3 for p in parts),'vertices':sum(len(p['positions'])//3 for p in parts),'joints':len(J)};assert model['statistics']['triangleCount']<=35000
from motion import merchant_walk
model=merchant_walk(model)
motionSeconds=time.perf_counter()-motionStart;serializeStart=time.perf_counter();(out/'model.json').write_text(json.dumps(model,separators=(',',':'),allow_nan=False));serializationSeconds=time.perf_counter()-serializeStart;(out/'author-receipt.json').write_text(json.dumps({'statistics':model['statistics'],'primarySurface':{'vertices':len(parts[0]['positions'])//3,'triangles':len(parts[0]['indices'])//3,'closed':m.is_watertight,'winding':m.is_winding_consistent,'components':m.body_count,'volume':m.volume},'seconds':time.perf_counter()-start,'stages':{'sourcePreparationSeconds':prepSeconds,'rigSeconds':rigSeconds,'geometrySeconds':geometrySeconds,'animationSeconds':motionSeconds,'modelSerializationSeconds':serializationSeconds},'scope':'native JSON authoring, no Blender, no new Core, no independent hidden body beneath the authored exterior; research only'},indent=2));(out/'face-regions.json').write_text(json.dumps(regions));print(model['statistics'],m.is_watertight, 'seconds',time.perf_counter()-start)
