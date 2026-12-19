"""Independent binary expected values for actual browser/Blender imports of final GLB."""
from authored_clips import *
data=load_authored_clips(sys.argv[6]);parts,nodes,ch,g=data;rows=[]
phases=[('idle',x) for x in [0,.125,.5,.875,1]]+[('walk',x) for x in [0,.5/48,.125,.26,.29,.5,.77,38/48,47.5/48,1]]+[('idle',0),('walk',.26),('idle',.5)]
phases+= [('artisan-'+a+'-contact-ik-v2',p) for a,p in phases]
for action,phase in phases:
 r,t,_,_=transforms(action,phase);samples=[]
 for name,(v,f,j,w) in parts.items():
  d=posed(data,name,action,phase)
  if j is None:ids=np.arange(len(v))
  else:
   ids=np.unique(np.r_[np.linspace(0,len(v)-1,min(12,len(v)),dtype=int),np.where((w>0).sum(1)>4)[0][:4]])
  samples.append({'name':name,'rigid':j is None,'count':len(v),'points':[{'index':int(i),'rest':v[i].tolist(),'position':d[i].tolist()} for i in ids]})
 rows.append({'action':action,'phase':phase,'parts':samples})
(out/'runtime-samples.json').write_text(json.dumps({'rows':rows,'groups':g['extras']['rigidSurfaceStudy']['groups'],'scope':'actual final GLB binary, point identity, off-key samples and repeated clip switches'},separators=(',',':'),allow_nan=False))
