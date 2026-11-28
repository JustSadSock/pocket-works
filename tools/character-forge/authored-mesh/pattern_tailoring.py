"""Independent flat-pattern drafting and indexed seam assembly, no physical drape claim.
Original geometry; use existing Forge binary reference only for fit/skin diagnostics.
"""
from motion_cut import *
from time import perf_counter
import trimesh
import xml.etree.ElementTree as ET

# Original 2D draft in metres; explicit placement, no cloth solver.
Y=np.array([.825,.86,.90,.94,.98,1.02,1.06,1.10,1.14,1.18,1.22,1.26,1.30,1.325,1.35,1.375,1.40,1.425,1.45,1.475])
W=np.array([.245,.234,.221,.204,.188,.174,.166,.164,.164,.169,.178,.185,.192,.199,.211,.225,.239,.25,.261,.267])
Zfront=np.interp(Y,[.825,.94,1.06,1.22,1.32,1.475],[.172,.177,.164,.178,.174,.101]);Zback=np.interp(Y,[.825,.94,1.06,1.22,1.32,1.475],[-.125,-.132,-.087,-.101,-.117,-.079]);N=28;U=np.linspace(-1,1,N+1);pit=12;neck=4;thick=.0025
names={x['name']:x['id'] for x in J}
def weight_for(x,y,z,arm=None):
 weights={};height=np.array([.87,1.04,1.17,1.30,1.46]);trunk=['root','spine05','spine03','spine01','spine01'];k=np.clip(np.searchsorted(height,y)-1,0,len(height)-2);u=np.clip((y-height[k])/(height[k+1]-height[k]),0,1);u=u*u*(3-2*u)
 for nm,v in [(trunk[k],1-u),(trunk[k+1],u)]:weights[names[nm]]=weights.get(names[nm],0)+v
 s='L' if x>0 else 'R';blend=np.clip((abs(x)-.115)/.14,0,1)*np.clip((y-1.20)/.15,0,1);blend=blend*blend*(3-2*blend)
 if arm is not None:blend=max(blend,arm)
 for b in weights:weights[b]*=1-blend
 weights[names['clavicle.'+s]]=blend*.28;weights[names['upperarm01.'+s]]=blend*.72
 a=sorted(weights.items(),key=lambda a:(-a[1],a[0]));a=a+[(0,0)]*(8-len(a));return np.array([j for j,w in a]),np.array([w for j,w in a])
def assemble():
 verts=[];weights=[];faces=[];panels={};seams={};uv=[]
 def vertex(q,flat,arm=None):
  i=len(verts);verts.append(q);weights.append(weight_for(*q,arm));uv.append(flat);return i
 def quad(a,b,c,d):faces.extend([[a,b,d],[a,d,c]])
 grids={}
 for sign,label in [(1,'front'),(-1,'back')]:
  g=np.zeros((len(Y),N+1),int);xy=[]
  for k,(y,width,zf,zb) in enumerate(zip(Y,W,Zfront,Zback)):
   for i,u in enumerate(U):
    reuse=label=='back' and ((i in (0,N) and (k<=pit or k==len(Y)-1)) or (k==len(Y)-1 and abs(i-N//2)>=neck))
    yf=y;theta=u*np.pi/2;x=width*np.sin(theta);zc=(zf+zb)*.5;depth=(zf-zb)*.5
    fold=.0045*np.sin(6*np.pi*u+1.2*y)*np.sin(np.pi*np.clip((1.17-y)/.345,0,1))**2
    z=zc+sign*(depth*np.cos(theta)+fold*np.cos(theta))
    if k>=pit:
     a=(k-pit)/(len(Y)-1-pit);opening=.064*np.sin(np.pi*a)
     z+=sign*opening*abs(u)**8
    if k==len(Y)-1:
     if abs(i-N//2)<neck:
      yf=y+(.018 if sign<0 else -.040)*(1-(abs(i-N//2)/neck)**2)
      z=zc+sign*(.076*np.sqrt(max(0,1-(abs(i-N//2)/neck)**2))+.016)
     else:
      yf=y-.014*abs(u);z=zc
    if reuse:g[k,i]=grids['front'][k,i]
    else:g[k,i]=vertex([x,yf,z],[u*width,yf])
    xy.append([u*width,yf])
  for k in range(len(Y)-1):
   for i in range(N):quad(g[k,i],g[k,i+1],g[k+1,i],g[k+1,i+1])
  grids[label]=g;panels[label]={'flatVertices':xy,'gridShape':[len(Y),N+1],'meshVertexIds':g.ravel().tolist()}
 seams['side L']=[int(grids['front'][k,N]) for k in range(pit+1)];seams['side R']=[int(grids['front'][k,0]) for k in range(pit+1)];seams['shoulders']=[int(grids['front'][-1,i]) for i in range(N+1) if abs(i-N//2)>=neck]
 for side in [-1,1]:
  s='L' if side>0 else 'R';i=N if side>0 else 0;hole=list(grids['front'][pit:,i])+list(grids['back'][pit+1:-1,i][::-1]);hole=np.array(hole);assert len(set(hole))==len(hole);h=np.array(verts)[hole];axis=P[names['lowerarm01.'+s]]-P[names['upperarm01.'+s]];axis/=np.linalg.norm(axis);center=P[names['upperarm01.'+s]];normal=np.array([axis[1]*-side,axis[0]*side,0]);normal/=np.linalg.norm(normal);b=np.cross(axis,normal);b/=np.linalg.norm(b)
  C=h.mean(0);ang=np.arctan2((h-C)@b,(h-C)@normal);prev=hole;flat=[];grid=[hole.tolist()]
  for k,t in enumerate([.28,.55,.80,1.]):
   c=center+axis*(.070+.108*t);radius=.078-.014*t;ring=c+radius*(np.cos(ang)[:,None]*normal+np.sin(ang)[:,None]*b)
   q=h*(1-t)+ring*t
   ids=np.array([vertex(x,[float(l)*.031,float(t)*.178],arm=float(t)) for l,x in enumerate(q)]);grid.append(ids.tolist())
   for l in range(len(hole)):quad(prev[l],prev[(l+1)%len(hole)],ids[l],ids[(l+1)%len(hole)])
   prev=ids
  panels['sleeve '+s]={'gridShape':[len(grid),len(hole)],'meshVertexIds':[i for rr in grid for i in rr],'flatVertices':[[float(i)*.031,float(k)*.0445] for k in range(len(grid)) for i in range(len(hole))]};seams['armhole '+s]=hole.tolist()
 v=np.array(verts);f=np.array(faces,dtype=np.int64);m=trimesh.Trimesh(v,f,process=False);m.fix_normals();f=m.faces
 q=np.argmin(np.linalg.norm(v[f].mean(1)-[0,1.16,.18],axis=1))
 if m.face_normals[q,2]<0:f=f[:,::-1]
 jj=np.array([a for a,b in weights]);ww=np.array([b for a,b in weights]);v,f,jj,ww,n=lined(v,f,jj,ww,thick);m=trimesh.Trimesh(v,f,process=False);m.fix_normals();f=m.faces;assert m.is_watertight and m.is_winding_consistent and m.volume>0
 p=make_part('authored artisan tunic',v,f,jj,ww,n,[.295,.34,.225],{'kind':'cloth','roughness':.96,'metallic':0},{'construction':'independent drafted front/back panels and separately cut short sleeves, welded side/shoulder/armhole seam identities, geometric placement, no draping simulation','liningMetres':thick,'seams':seams})
 c=.90+.065*np.sin(v[:n,0]*83+v[:n,1]*14)**2+.03*np.sin(v[:n,1]*211)**2;c[np.unique(np.concatenate([np.array(x) for x in seams.values()]))]*=.81;p['vertexTint']=np.repeat(np.r_[c,c][:,None],3,axis=1).ravel().tolist()
 # Open the underarm seam in the flat sleeve, preserve welded IDs in 3D.
 for side in ['L','R']:
  sleeve=panels['sleeve '+side];rr,cc=sleeve['gridShape'];gid=np.array(sleeve['meshVertexIds']).reshape(rr,cc);i=N if side=='L' else 0;gf=np.array(panels['front']['flatVertices']).reshape(len(Y),N+1,2);gb=np.array(panels['back']['flatVertices']).reshape(len(Y),N+1,2);cut=np.r_[gf[pit:,i],gb[pit+1:-1,i][::-1],gf[pit:pit+1,i]];head=np.r_[0,np.cumsum(np.linalg.norm(np.diff(cut,axis=0),axis=1))];cuff=v[gid[-1]];cl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[cuff,cuff[:1]],axis=0),axis=1))];flat=[]
  for k in range(rr):
   t=k/(rr-1);dist=head*(1-t)+cl*t;flat.extend(np.c_[dist-dist[-1]/2,np.full(cc+1,t*.178)].tolist())
  sleeve.update(gridShape=[rr,cc+1],meshVertexIds=np.c_[gid,gid[:,0]].ravel().tolist(),flatVertices=flat,headSeamLengthMetres=float(head[-1]),cuffLengthMetres=float(cl[-1]))
 spec={'units':'metres','panels':panels,'seams':seams,'outerVertexCount':n,'method':'original geometric pattern placement; no physical draping or tailoring-grade flattening claim'}
 # Quantify rather than conceal cut-to-placement distortion.
 for panel in panels.values():
  rr,cc=panel['gridShape'];flat=np.array(panel['flatVertices']);gid=np.array(panel['meshVertexIds']);fs=[]
  for k in range(rr-1):
   for i in range(cc-1):
    a=k*cc+i;b=a+1;c=a+cc;d=c+1;fs.extend([[a,b,d],[a,d,c]])
  fs=np.array(fs);edges=np.unique(np.sort(np.r_[fs[:,[0,1]],fs[:,[1,2]],fs[:,[2,0]]],axis=1),axis=0);length=np.linalg.norm(flat[edges[:,0]]-flat[edges[:,1]],axis=1);fit=np.linalg.norm(v[gid[edges[:,0]]]-v[gid[edges[:,1]]],axis=1);ratio=fit[length>1e-8]/length[length>1e-8];panel['flatTriangles']=fs.tolist();panel['placementEdgeRatio']={'min':float(ratio.min()),'p95':float(np.percentile(ratio,95)),'max':float(ratio.max())}
 return p,spec
def pattern_svg(spec,path):
 root=ET.Element('svg',xmlns='http://www.w3.org/2000/svg',viewBox='0 0 1200 900');ET.SubElement(root,'rect',width='1200',height='900',fill='#f9f4e8')
 for k,(name,p) in enumerate(spec['panels'].items()):
  r,c=p['gridShape'];v=np.array(p['flatVertices']).reshape(r,c,2);v=(v-v.min((0,1)))*650;v[:,:,1]=v[:,:,1].max()-v[:,:,1];v+=np.array([70+(k%2)*580,70+(k//2)*550]);boundary=np.r_[v[0],v[1:,-1],v[-1,-2::-1],v[-2:0:-1,0]];ET.SubElement(root,'polygon',points=' '.join(f'{a:.3f},{b:.3f}' for a,b in boundary),fill='#d9d5bf',stroke='#373e38',**{'stroke-width':'2'});label=ET.SubElement(root,'text',x=str(70+(k%2)*580),y=str(45+(k//2)*550),fill='#333',**{'font-size':'20'});label.text=name
 ET.ElementTree(root).write(path,encoding='unicode')
if __name__=='__main__':
 start=perf_counter();p,spec=assemble();elapsed=perf_counter()-start;(out/'pattern.json').write_text(json.dumps(spec,separators=(',',':'),allow_nan=False));pattern_svg(spec,out/'pattern.svg');m=trimesh.Trimesh(np.array(p['positions']).reshape(-1,3),np.array(p['indices']).reshape(-1,3),process=False);m.export(out/'pattern-assembled.obj');(out/'pattern-document.json').write_text(json.dumps({'version':1,'rig':[{k:j[k] for k in ['id','name','parent','position','local']} for j in J],'parts':[p]},separators=(',',':'),allow_nan=False));print('triangles',len(p['indices'])//3,'build',elapsed,flush=True);start=perf_counter();rows=audit(p,[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]);(out/'pattern-control.json').write_text(json.dumps(rows,indent=2));(out/'pattern-timing.json').write_text(json.dumps({'draftAndAssembleSeconds':elapsed,'controlAuditSeconds':perf_counter()-start,'manualVertexEdits':0,'attempts':1},indent=2))
