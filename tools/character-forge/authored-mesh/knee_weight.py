"""Single bounded knee field solve: existing geometry, paired ring weights, no ground or motion edits."""
from authored_clips import *
from scipy.optimize import least_squares
from time import perf_counter
start=perf_counter();path=Path(sys.argv[6]);spec=json.loads(Path(sys.argv[7]).read_text());data=load_authored_clips(path)
parts={p['name']:p for p in spec['parts']};names={j['name']:j['id'] for j in J};train=[(a,p) for a in ['walk','artisan-walk-contact-ik-v2'] for p in [0,.125,.26,.29,.375,.5,.625,.75,.77,38/48,.875]];states=[('rest',0)]+[(a,p) for a in ['idle','artisan-idle-contact-ik-v2'] for p in np.arange(9)/8]+[(a,p) for a in ['walk','artisan-walk-contact-ik-v2'] for p in [i/48 for i in range(49)]+[(6*i+.5)/48 for i in range(8)]+[.26,.29,.77]];ringids=[6,7,8,9,10];reports={}
for side in ['L','R']:
 name='trousers '+side;p=parts[name];v,f,j,w=data[0][name];n=p['outerVertexCount'];assert n==320 and len(v)==640;ring=np.tile(np.repeat(np.arange(16),20),2);jlo=names['lowerleg01.'+side];jhi=names['upperleg02.'+side];dense=np.zeros((len(v),len(J)));np.add.at(dense,(np.arange(len(v))[:,None],j),w);base=dense.copy();E=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);L=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1);assert L.min()>1e-6;relevant=np.isin(ring[E],ringids).any(1);edge=E[relevant];el=L[relevant];indicator=(ring[:,None]==np.array(ringids)[None,:]).astype(float);lo=np.array([-min(.15,base[ring==i,jhi].min()) for i in ringids]);hi=np.array([min(.15,base[ring==i,jlo].min()) for i in ringids]);cache=[]
 for a,ph in train:
  r,t,_,_=transforms(a,ph);d=skin(v,j,w,r,t);body=skin(B,bj,bw,r,t);sd,c,inside=sdf(body,BF,d,True);vec=d-c;norm=np.linalg.norm(vec,axis=1);normal=vec/np.maximum(norm,1e-8)[:,None]*np.where(sd<0,-1,1)[:,None];delta=v@r[jhi].T+t[jhi]-(v@r[jlo].T+t[jlo]);select=np.isin(ring,ringids)&(sd<.008)&((sd<0)==inside);cache.append((d,delta,sd[select],normal[select],select))
 def residual(x):
  field=indicator@x;rr=[]
  for d,delta,sd,normal,sel in cache:
   q=d+delta*field[:,None];ratio=np.linalg.norm(q[edge[:,0]]-q[edge[:,1]],axis=1)/el;rr.extend(np.maximum(0,ratio-1.15)/.15);projected=sd+np.sum(normal*(q[sel]-d[sel]),1);rr.extend(np.maximum(0,-projected)/.015)
  rr.extend(x/.15);return np.array(rr)
 fit=least_squares(residual,np.zeros(len(ringids)),bounds=(lo,hi),max_nfev=35);field=indicator@fit.x;dense[:,jhi]+=field;dense[:,jlo]-=field;assert dense.min()>=-1e-8;dense=np.maximum(dense,0);jj=np.argsort(-dense,axis=1,kind='stable')[:,:8];ww=np.take_along_axis(dense,jj,axis=1);ww/=ww.sum(1)[:,None];w4=ww[:,:4]/ww[:,:4].sum(1)[:,None];q={**p,'joints8':jj.ravel().tolist(),'weights8':ww.ravel().tolist(),'joints':jj[:,:4].ravel().tolist(),'weights':w4.ravel().tolist()};q['authoredSpec']={**p['authoredSpec'],'kneeWeightStudy':{'ringIds':ringids,'deltaUpperleg02':fit.x.tolist(),'method':'single least-squares actual-motion edge excess and linearized source body distance; no geometry changes'}};parts[name]=q
 summary={};rows=[]
 for a,ph in states:
  r,t,_,_=transforms(a,ph);body=skin(B,bj,bw,r,t)
  for label,jx,wx in [('old',j,w),('new',jj,ww)]:
   d=skin(v,jx,wx,r,t);_,pairs=classify(np.r_[d,body],np.r_[f,BF+len(v)],len(v),len(f));ratio=np.linalg.norm(d[E[:,0]]-d[E[:,1]],axis=1)/L;row={'action':a,'phase':float(ph),'variant':label,'self':sum(b<len(f) for a,b in pairs),'body':sum(b>=len(f) for a,b in pairs),'max':float(ratio.max()),'p95':float(np.sort(ratio)[int((len(ratio)-1)*.95)]),'collapsed':int((ratio<.1).sum())}
   if ph in [0,.26,.29,.77,38/48]:
    outer=f[np.max(f,1)<n];points=np.r_[d[:n],d[outer].mean(1)];sd,_,inside=sdf(body,BF,points,True);neg=(sd<0)&inside;area=np.linalg.norm(np.cross(d[outer[:,1]]-d[outer[:,0]],d[outer[:,2]]-d[outer[:,0]]),axis=1)/2;row.update(depthMm=float(-sd[neg].min(initial=0)*1000),areaCm2=float(area[neg[n:]].sum()*1e4))
   rows.append(row);z=summary.setdefault(label,{})
   for k in ['self','body','max','p95','collapsed','depthMm','areaCm2']:
    if k in row:z[k]=max(z.get(k,0),row[k])
 reports[name]={'deltas':fit.x.tolist(),'residualBefore':float(np.linalg.norm(residual(np.zeros(len(ringids))))),'residualAfter':float(np.linalg.norm(fit.fun)),'summary':summary,'rows':rows};print(name,fit.x,summary,flush=True)
(out/'knee-candidate-document.json').write_text(json.dumps({**spec,'parts':list(parts.values())},separators=(',',':'),allow_nan=False));(out/'knee-study.json').write_text(json.dumps({'method':'one bounded knee skin field solve; full source anatomy, 139 states; no geometry or motion changes; per-part isolated control, not full costume or native admission','parts':reports,'seconds':perf_counter()-start,'adopted':False},separators=(',',':'),allow_nan=False))
