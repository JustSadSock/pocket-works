import json,sys
from pathlib import Path
import numpy as np
out=Path(sys.argv[1]);period={'wool':.1,'linen':.08,'leather':.12,'metal':.18,'skin':.1};rows=[]
for name in ['garment','material']:
 for x in json.loads((out/(name+'-parts.json')).read_text()):
  v=np.array(x['positions']).reshape(-1,3);uv=np.array(x['texcoords']).reshape(-1,2);f=np.array(x['indices']).reshape(-1,3);e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);U=np.linalg.norm(uv[e[:,0]]-uv[e[:,1]],axis=1);p=period[x['material']['kind']];r=U[L>1e-8]*p/L[L>1e-8];seams=np.array(x.get('periodicSeams',[]),int).reshape(-1,2);N=np.array(x['normals']).reshape(-1,3)
  if len(seams):
   du=uv[seams[:,0]]-uv[seams[:,1]];phase=float(np.max(np.abs(du-np.round(du))));gap=float(np.linalg.norm(v[seams[:,0]]-v[seams[:,1]],axis=1).max());normal=float(np.linalg.norm(N[seams[:,0]]-N[seams[:,1]],axis=1).max());assert phase<1e-7 and gap<1e-7 and normal<1e-7
  else:phase=gap=normal=None
  rows.append({'name':x['name'],'periodM':p,'nominalTexelsPerM':256/p,'edgeMetricRatioP05P50P95':np.percentile(r,[5,50,95]).tolist(),'periodicSeamPairs':len(seams),'phaseResidual':phase,'seamGapM':gap,'normalResidual':normal,'scope':'edge length ratios, not area/isometry or seam artistic proof'})
(out/'uv-receipt.json').write_text(json.dumps(rows,indent=2));print(json.dumps(rows,indent=2))
