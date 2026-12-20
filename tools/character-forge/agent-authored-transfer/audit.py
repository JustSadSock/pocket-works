import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'native-hybrid-study'))
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'authored-mesh'))
"""Read native GLB or source model, audit full actual surface, and render matched previews."""
import json,sys,time,struct,math,subprocess
from pathlib import Path
from collections import Counter
import numpy as np
from scipy.spatial.transform import Rotation as R,Slerp
from PIL import Image,ImageDraw,ImageFont
from numba import njit
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'authored-mesh'))
sys.path.insert(0,str(Path(__file__).resolve().parent/'work'))
from collision import classify
def glb_data(path):
 blob=Path(path).read_bytes();n=struct.unpack_from('<I',blob,12)[0];g=json.loads(blob[20:20+n]);b=blob[28+n:];nodes=g['nodes'];joints=g['skins'][0]['joints'];parents={c:i for i,x in enumerate(nodes) for c in x.get('children',[])}
 def acc(i):
  a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt=np.dtype({5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]);w={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];q=np.ndarray((a['count'],w),dtype=dt,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*w),dt.itemsize)).copy()
  if a.get('normalized',False):
   if dt.kind!='u' or dt.itemsize>2:raise ValueError('Unsupported normalized accessor')
   q=q.astype(np.float64)/np.iinfo(dt).max
  return q
 ib=acc(g['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);clips={};parts=[]
 for a in g['animations']:
  tracks={}
  for c in a['channels']:
   s=a['samplers'][c['sampler']];t=acc(s['input']).ravel();v=acc(s['output']);key=c['target']['path'];assert s.get('interpolation','LINEAR')=='LINEAR';tracks[c['target']['node'],key]=(t,Slerp(t,R.from_quat(v)) if key=='rotation' else v)
  clips[a['name']]=tracks
 for i,node in enumerate(nodes):
  if 'mesh' not in node:continue
  for p in g['meshes'][node['mesh']]['primitives']:
   a=p['attributes'];v=acc(a['POSITION']).astype(float);f=acc(p['indices']).reshape(-1,3).astype(int);col=np.tile(np.asarray(g['materials'][p['material']]['pbrMetallicRoughness']['baseColorFactor'][:3],dtype=np.float64),(len(v),1));
   if 'COLOR_0' in a:
    ca=g['accessors'][a['COLOR_0']];assert ca['componentType']==5126 or (ca['componentType'] in [5121,5123] and ca.get('normalized',False)), 'Unsupported COLOR_0 format';col*=acc(a['COLOR_0'])[:,:3]
   js=np.concatenate([acc(a[k]) for k in sorted(a) if k.startswith('JOINTS_')],1) if 'JOINTS_0' in a else None;w=np.concatenate([acc(a[k]) for k in sorted(a) if k.startswith('WEIGHTS_')],1) if js is not None else None;parts.append((p.get('extras',{}).get('part',node.get('name',str(i))),v,f,js,w,col,i if js is None else None))
 def transform(action,phase):
  tr=clips.get(action,{});world={}
  def node(i):
   if i in world:return world[i]
   n=nodes[i];q=np.array(n.get('rotation',[0,0,0,1.]));t=np.array(n.get('translation',[0,0,0.]),float)
   if (i,'rotation') in tr:x,v=tr[i,'rotation'];q=v([x[-1]*phase]).as_quat()[0]
   if (i,'translation') in tr:x,v=tr[i,'translation'];t=np.array([np.interp(x[-1]*phase,x,v[:,k]) for k in range(3)])
   M=np.eye(4);M[:3,:3]=R.from_quat(q).as_matrix();M[:3,3]=t;world[i]=node(parents[i])@M if i in parents else M;return world[i]
  w=np.array([node(i) for i in joints]);M=w@ib
  for p in parts:
   if p[-1] is not None:node(p[-1])
  return M[:,:3,:3],M[:,:3,3],w[:,:3,3],world
 return parts,transform

def model_data(m):
 j=m['joints'];p=np.array([x['position'] for x in j]);parts=[]
 for s in m['parts']:
  v=np.array(s['positions']).reshape(-1,3);f=np.array(s['indices']).reshape(-1,3);color=np.tile(s['color'],(len(v),1)).astype(float);color*=np.array(s.get('vertexTint',np.ones(len(v)*3))).reshape(-1,3);n=8 if 'weights8' in s else 4;js=np.array(s.get('joints8',s['joints'])).reshape(-1,n);w=np.array(s.get('weights8',s['weights'])).reshape(-1,n);parts.append((s['name'],v,f,js,w,color,None))
 t=np.array(m['sampledWalk']['rotations']);x=np.linspace(0,1,len(t));interp=[Slerp(x,R.from_quat(t[:,k])) for k in range(len(j))];off=np.array(m['sampledWalk']['offsets']);
 def transforms(action,phase):
  q=np.zeros((len(j),4));q[:,3]=1;offset=np.zeros(3)
  if action=='walk':q=np.array([s([phase]).as_quat()[0] for s in interp]);offset=np.array([np.interp(phase,x,off[:,k]) for k in range(3)])
  elif action=='idle':
   for a in j:
    if a['role']=='spine':q[a['id']]=R.from_rotvec(np.array(a['axis'])*(.045*np.sin(phase*4*np.pi))).as_quat()
  rot=[];pos=[];local=R.from_quat(q).as_matrix()
  for a in j:
   i=a['id'];parent=a['parent'];loc=np.array(a['local']);rot.append(local[i] if parent<0 else rot[parent]@local[i]);pos.append(loc+offset if parent<0 else pos[parent]+rot[parent]@loc)
  rot=np.array(rot);pos=np.array(pos);return rot,pos-np.einsum('nij,nj->ni',rot,p),pos,{}
 return parts,transforms

def posed(data,action,phase):
 parts,trans=data;r,t,pos,world=trans(action,phase);vs=[]
 for name,v,f,j,w,col,node in parts:
  if j is None:M=world[node];q=v@M[:3,:3].T+M[:3,3]
  else:q=((np.einsum('nkij,nj->nki',r[j],v)+t[j])*w[:,:,None]).sum(1)
  vs.append(q)
 return vs,pos

def inventory(data):
 V=[];F=[];owner=[];E=[];length=[];n=0
 for i,(name,v,f,*_) in enumerate(data[0]):
  V.append(v);F.append(f+n);owner.extend([i]*len(f));e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);E.append(e+n);length.append(np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1));n+=len(v)
 return np.concatenate(V),np.concatenate(F),np.array(owner),np.concatenate(E),np.concatenate(length)
# Use archived raster algorithm, but no pose_tailor import or model dependence.
@njit(cache=True)
def raster(v,f,colors,N):
 zbuf=np.full((N,N),-1e9);img=np.full((N,N,3),238,dtype=np.uint8)
 for i in range(len(f)):
  a,b,c=v[f[i]];xmin=max(0,int(np.floor(min(a[0],b[0],c[0]))));xmax=min(N-1,int(np.ceil(max(a[0],b[0],c[0]))));ymin=max(0,int(np.floor(min(a[1],b[1],c[1]))));ymax=min(N-1,int(np.ceil(max(a[1],b[1],c[1]))));den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if abs(den)<1e-10:continue
  for y in range(ymin,ymax+1):
   for x in range(xmin,xmax+1):
    u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den;w=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den;t=1-u-w
    if min(u,w,t)<0:continue
    depth=u*a[2]+w*b[2]+t*c[2]
    if depth>zbuf[y,x]:
     zbuf[y,x]=depth
     for k in range(3):img[y,x,k]=colors[i,k]
 return img
def render(data,action='rest',phase=0,angle=.55,N=480,height=1.90,center=(0,.88,0),pitch=.08):
 vs,pos=posed(data,action,phase);rot=R.from_euler('xy',[pitch,angle]);v=[];f=[];colors=[];off=0;rootz=pos[0,2] if action=='walk' else 0
 for s,q in zip(data[0],vs):
  name,_,tri,_,_,col,_=s;cam=rot.apply(q-np.array(center)-[0,0,rootz]);xyz=cam[tri];n=np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-12);shade=.5+.5*np.maximum(0,n@np.array([-.35,.65,.67]));t=np.clip(np.sqrt(np.maximum(col[tri].mean(1),0))*shade[:,None]*255,0,255).astype(np.uint8);cam[:,0]=cam[:,0]*N/height+N/2;cam[:,1]=N/2-cam[:,1]*N/height;v.append(cam);f.append(tri+off);colors.append(t);off+=len(q)
 return Image.fromarray(raster(np.concatenate(v),np.concatenate(f),np.concatenate(colors),N))
def main():
 start=time.perf_counter();out=Path(sys.argv[1]);model=json.loads((out/'model.json').read_text());old=Path(sys.argv[2]);mode=sys.argv[3] if len(sys.argv)>3 else 'quick'
 new=model_data(model);label='source model'
 if (out/'character.glb').exists():new=glb_data(out/'character.glb');label='actual native GLB'
 old0=glb_data(old);V,F,owner,E,L=inventory(new);valid=L>1e-6;regions=json.loads((out/'face-regions.json').read_text());assert len(regions)==len(new[0][0][2]);partnames=[p[0] for p in new[0]];rows=[]
 reg_edges={}
 for name in sorted(set(regions)):
  f0=F[:len(regions)][np.array(regions)==name];e0=np.unique(np.sort(np.r_[f0[:,[0,1]],f0[:,[1,2]],f0[:,[2,0]]],1),axis=0);l0=np.linalg.norm(V[e0[:,0]]-V[e0[:,1]],axis=1);reg_edges[name]=(e0,l0)
 font=ImageFont.load_default(size=17);N=480;im=Image.new('RGB',(3*N,2*(N+32)),(247,245,240));draw=ImageDraw.Draw(im)
 for i,(data,name) in enumerate([(old0,'Finish II - archived GLB'),(new,'Traveling merchant - '+label)]):
  draw.text((12,i*(N+32)+7),name,fill=(20,20,20),font=font)
  for j,a in enumerate([0,.6,np.pi/2]):im.paste(render(data,angle=a,N=N),(j*N,i*(N+32)+32))
 im.save(out/'comparison.png');render(new,N=720).save(out/'hero.png');render(new,N=640,height=.32,center=(0,1.59,.03)).save(out/'face.png');render(new,N=640,height=.28,center=(.287,.80,.04),angle=.85).save(out/'hand.png')
 for size in [24,32,64,80,128,256,512]:
  for name,data in [('control',old0),('hybrid',new)]:render(data,N=size,angle=.55,pitch=.35).save(out/f'{name}-{size}.png')
 ph=[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)] if mode=='quick' else [('rest',0)]+[('idle',i/8) for i in range(9)]+[('walk',i/48) for i in range(49)]+[('walk',(6*i+.5)/48) for i in range(8)]+[('walk',.26),('walk',.29),('walk',.77)]
 for a,p in ph:
  vs,pos=posed(new,a,p);v=np.concatenate(vs);_,pairs=classify(v,F,len(v),len(F));ratio=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1)[valid]/L[valid];counts=Counter((partnames[owner[x]],partnames[owner[y]]) for x,y in pairs);reg=Counter(tuple(sorted([regions[x],regions[y]])) for x,y in pairs if owner[x]==owner[y]==0);r={'action':a,'phase':p,'self':sum(owner[x]==owner[y] for x,y in pairs),'layer':sum(owner[x]!=owner[y] for x,y in pairs),'max':float(ratio.max()),'p95':float(np.sort(ratio)[int((len(ratio)-1)*.95)]),'collapsed':int((ratio<.1).sum()),'pairs':pairs,'byPart':{' / '.join(k):v for k,v in counts.items()},'primaryByRegion':{' / '.join(k):v for k,v in reg.items()}};r['worstEdge']=E[valid][ratio.argmax()].tolist();r['worstBindMidpoint']=V[E[valid][ratio.argmax()]].mean(0).tolist();r['regionStretch']={}
  for name,(e,l) in reg_edges.items():
   q=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)[l>1e-6]/l[l>1e-6];r['regionStretch'][name]={'max':float(q.max()),'p95':float(np.sort(q)[int((len(q)-1)*.95)]),'collapsed':int((q<.1).sum())}
  rows.append(r);print(a,p,r['self'],r['layer'],r['max'],r['p95'],r['primaryByRegion'],flush=True);(out/'audit-progress.json').write_text(json.dumps(rows,separators=(',',':'),default=int))
 sole=[];v0=new[0][0][1];for0=np.where(v0[:,1]<.011)[0];sole=[for0[v0[for0,0]>0],for0[v0[for0,0]<0]];contact=[];samples=[posed(new,'walk',p/384)[0][0] for p in range(385)];anchors={};pen=vert=drift=0;ground=.002;stride=.50;duty=.62
 for cyc in range(3):
  for k in range(385 if cyc==2 else 384):
   phase=k/384;d=samples[k];pen=max(pen,max(0,ground-d[for0,1].min())*1000)
   for side,ids,o in [(0,sole[0],0),(1,sole[1],.5)]:
    active=(phase+o)%1<duty;v=d[ids]+[0,0,cyc*stride];anchor=v.mean(0)
    if active:
     anchors.setdefault(side,anchor.copy());s=float(np.linalg.norm((anchor-anchors[side])[[0,2]])*1000);h=float((v[:,1].min()-ground)*1000);vert=max(vert,abs(h));drift=max(drift,s);contact.append({'cycle':cyc,'phase':phase,'side':side,'verticalMm':h,'slideMm':s})
    else:anchors.pop(side,None)
 summary={'scope':label+'; whole dressed surface and all separate parts, strict noncoplanar triangle crossings, no independent hidden full-body audit; unapproved proposed profile, not P0 acceptance','states':len(rows),'maxima':{k:max(r[k] for r in rows) for k in ['self','layer','max','p95','collapsed']},'rest':rows[0],'shortEdges':int((~valid).sum()),'contact':{'penetrationMm':pen,'verticalMm':vert,'slideMm':drift,'samples':len(contact),'gate':pen<=3 and vert<=10 and drift<=10,'schedule':'authored flat-foot duty .62, not old Cyclic49 source','rows':contact},'seconds':time.perf_counter()-start,'rows':rows};
 if model['spec'].get('contactSchedule'):
  from rocker_contact import rocker_contact
  if label=='actual native GLB':
   blob=(out/'character.glb').read_bytes();n=struct.unpack_from('<I',blob,12)[0];doc=json.loads(blob[20:20+n]);assert doc['extras']['spec']['contactSchedule']==model['spec']['contactSchedule']
  summary['contact']=rocker_contact(new,posed,model['spec']['contactSchedule'])
 (out/'audit.json').write_text(json.dumps(summary,separators=(',',':'),allow_nan=False,default=int));print({k:v for k,v in summary.items() if k not in ['rows','rest','contact']}, {k:v for k,v in summary['contact'].items() if k!='rows'},flush=True)
 
 for action,duration in [('idle',2),('walk',model['spec']['walkDuration'])]:
  for angle,name in [(0,'front'),(.6,'quarter'),(np.pi/2,'side')]:
   n=48;fps=n/duration;proc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','384x384','-r',str(fps),'-i','-','-c:v','libx264','-pix_fmt','yuv420p',str(out/f'{action}-{name}.mp4')],stdin=subprocess.PIPE);frames=[render(new,action,i/n,angle,N=384).tobytes() for i in range(n)];
   for i in range(n*3):proc.stdin.write(frames[i%n])
   proc.stdin.close();assert proc.wait()==0
 
if __name__=='__main__':main()
