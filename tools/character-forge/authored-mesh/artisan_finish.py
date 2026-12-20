"""New independently cut leather work apron; preserved P0.7 waist and rigid supports."""
from motion_cut import *
from time import perf_counter
from copy import deepcopy
import trimesh
base=json.loads(Path(sys.argv[6]).read_text());parts={p['name']:p for p in base['parts']};old=parts['authored leather work apron'];tunic=parts['authored artisan tunic'];T=np.array(tunic['positions']).reshape(-1,3);TF=np.array(tunic['indices']).reshape(-1,3);TJ=np.array(tunic['joints8']).reshape(-1,8);TW=np.array(tunic['weights8']).reshape(-1,8);TF=TF[np.max(TF,axis=1)<tunic['outerVertexCount']];tri=T[TF];ea=tri[:,1]-tri[:,0];eb=tri[:,2]-tri[:,0];oldv=np.array(old['positions']).reshape(-1,3);oldj=np.array(old['joints8']).reshape(-1,8);oldw=np.array(old['weights8']).reshape(-1,8);oldn=old['outerVertexCount'];fixed=old['authoredSpec']['fixedOuterVertices'];cols=len(fixed);rows=19;n=rows*cols
def ray(y,theta):
 o=np.array([0.,y,.025]);d=np.array([np.sin(theta),0,np.cos(theta)]);h=np.cross(d,eb);det=np.einsum('ij,ij->i',ea,h);ok=abs(det)>1e-10;inv=np.divide(1,det,out=np.zeros_like(det),where=ok);s=o-tri[:,0];u=inv*np.einsum('ij,ij->i',s,h);q=np.cross(s,ea);v=inv*(q@d);dist=inv*np.einsum('ij,ij->i',eb,q);valid=ok&(u>=-1e-7)&(v>=-1e-7)&(u+v<=1+1e-7)&(dist>0)&(dist<.4);assert valid.any();idx=np.argmin(np.where(valid,dist,np.inf));ids=TF[idx];bary=np.maximum(0,[1-u[idx]-v[idx],u[idx],v[idx]]);bary/=sum(bary);dense=np.zeros(len(J))
 for k,i in enumerate(ids):np.add.at(dense,TJ[i],TW[i]*bary[k])
 ix=np.argsort(-dense,kind='stable')[:8];ww=dense[ix];ww/=ww.sum();return o+dist[idx]*d,d,ix,ww,{'vertices':ids.tolist(),'bary':bary.tolist()}
def create():
 vv=[];inner=[];jj=[];ww=[];bind=[];flat=[];colors=[]
 for k in range(rows):
  a=k/(rows-1)
  for i in range(cols):
   u=2*i/(cols-1)-1;edge=abs(u);hem=.835+.018*edge**4+.009*u;y=hem+(1.052-hem)*a;theta=u*(.97-.17*a)+.045*(1-a);p,d,j,w,b=ray(y,theta);fold=(.006+.006*(1-a))*(.5+.5*np.cos(5*np.pi*u+1.2*a))*(1-a)**.6;crease=.0035*np.exp(-((a-.31-.07*u)/.035)**2);border=.003*np.exp(-((edge-.93)/.035)**2)+.003*np.exp(-((a-.045)/.025)**2);offset=.014+.011*(1-a)+fold+crease+border;v=p+offset*d;iv=v-(.003+border*.3)*d
   if k==rows-1:
    idx=fixed[i];v=oldv[idx].copy();iv=oldv[idx+oldn].copy();j=oldj[idx];w=oldw[idx];b=old['authoredSpec']['outerBindings'][idx]
   vv.append(v);inner.append(iv);jj.append(j);ww.append(w);bind.append(b);flat.append([u*(.18-.055*a),y-1.052]);shade=(.84+.09*np.sin(5*np.pi*u+1.2*a)**2+.035*np.sin(123*y+32*u)**2);shade*=.82 if edge>.91 or a<.06 else 1.;colors.append([shade,shade*.97,shade*.91])
 v=np.r_[vv,inner];f=[]
 for k in range(rows-1):
  for i in range(cols-1):
   a=k*cols+i;b=a+1;c=a+cols;d=c+1;f.extend([[a,b,d],[a,d,c]])
 f=np.array(f);rim=[]
 for a,b in boundaries(f):rim.extend([[b,a,a+n],[b,a+n,b+n]])
 f=np.r_[f,f[:,::-1]+n,np.array(rim)];m=trimesh.Trimesh(v,f,process=False);m.fix_normals();f=m.faces;assert m.is_watertight and m.is_winding_consistent and m.volume>0
 p=deepcopy(old);j=np.r_[jj,jj];w=np.r_[ww,ww];w4=w[:,:4]/w[:,:4].sum(1)[:,None];p.update(positions=v.ravel().tolist(),indices=f.ravel().tolist(),normals=normals(v,f).ravel().tolist(),joints=j[:,:4].ravel().tolist(),weights=w4.ravel().tolist(),joints8=j.ravel().tolist(),weights8=w.ravel().tolist(),outerVertexCount=n,color=[.31,.175,.082],vertexTint=np.r_[colors,colors].ravel().tolist());s=p['authoredSpec'];s.update(outerBindings=bind,fixedOuterVertices=list(range(n-cols,n)),construction='original flat work apron; shaped hem, radiating gathering, raised folded edges and transverse crease');remap={idx:n-cols+i for i,idx in enumerate(fixed)}|{idx+oldn:2*n-cols+i for i,idx in enumerate(fixed)};s['fixedBindings']=[dict(b,vertex=remap[b['vertex']]) for b in s['fixedBindings']];return p,flat
if __name__=='__main__':
 start=perf_counter();p,flat=create();elapsed=perf_counter()-start;parts[p['name']]=p;base['parts']=list(parts.values());(out/'finished-document.json').write_text(json.dumps(base,separators=(',',':'),allow_nan=False));(out/'apron-pattern.json').write_text(json.dumps({'flatVertices':flat,'rows':rows,'cols':cols,'fixedUpperSeam':p['authoredSpec']['fixedOuterVertices'],'units':'metres'},indent=2));print('tris',len(p['indices'])//3,'build',elapsed,flush=True);start=perf_counter();r=audit(p,[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48)]);(out/'apron-control.json').write_text(json.dumps(r,indent=2));(out/'apron-timing.json').write_text(json.dumps({'authorAndBindSeconds':elapsed,'controlSeconds':perf_counter()-start,'manualVertexEdits':0},indent=2))
