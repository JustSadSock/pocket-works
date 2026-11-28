"""Locate residual lower-costume defects on exact native original and adapted clips."""
from authored_clips import *
path=Path(sys.argv[6]);data=load_authored_clips(path);phases=[0,.26,.29,.77,38/48];report={}
for name in ['trousers L','trousers R','boot L','boot R']:
 v,f,j,w=data[0][name];e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);length=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);valid=length>1e-6;e=e[valid];length=length[valid];mid=v[e].mean(1);y=mid[:,1];bins=[('collar/ankle',0,.18),('lower calf',.18,.36),('upper calf',.36,.45),('knee',.45,.57),('lower thigh',.57,.71),('upper thigh',.71,.85)] if name.startswith('trousers') else [('sole',-.02,.018),('lower upper',.018,.06),('instep/ankle',.06,.118),('collar',.118,.15)]
 rows=[];depth=[]
 for action in ['walk','artisan-walk-contact-ik-v2']:
  for phase in [i/48 for i in range(49)]+[(6*i+.5)/48 for i in range(8)]+[.26,.29,.77]:
   d=posed(data,name,action,phase);ratio=np.linalg.norm(d[e[:,0]]-d[e[:,1]],axis=1)/length
   counts={tag:int(((y>=lo)&(y<hi)&(ratio>1.15)).sum()) for tag,lo,hi in bins};idx=np.argmax(ratio);rows.append({'action':action,'phase':phase,'p95':float(np.sort(ratio)[int((len(ratio)-1)*.95)]),'max':float(ratio.max()),'maxEdgeMidpoint':mid[idx].tolist(),'aboveThresholdByRegion':counts})
   if phase not in phases:continue
   r,t,_,_=transforms(action,phase);bb=skin(B,bj,bw,r,t);sd,_,inside=sdf(bb,BF,d,True);neg=(sd<0)&inside;idx=int(np.argmin(np.where(neg,sd,np.inf)));depth.append({'action':action,'phase':phase,'maxDepthMm':float(-sd[neg].min(initial=0)*1000),'bindPoint':v[idx].tolist(),'posedPoint':d[idx].tolist(),'vertex':idx,'insideCount':int(neg.sum())})
 report[name]={'worstStretch':max(rows,key=lambda x:x['p95']),'worstDepth':max(depth,key=lambda x:x['maxDepthMm']),'rows':rows,'depth':depth}
 print(name,report[name]['worstStretch'],report[name]['worstDepth'],flush=True)
(out/'lower-localization.json').write_text(json.dumps(report,indent=2))
