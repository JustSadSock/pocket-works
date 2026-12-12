"""Independent binary samples for CPU all-vertex and GPU stratified checks."""
from audit import glb_data,posed
from pathlib import Path
import json,sys,numpy as np
root=Path(sys.argv[1]);data=glb_data(root/'character.glb');rows=[]
for action in ['idle','walk']:
 for i in range(9):
  phase=i/8;vv,_=posed(data,action,phase);parts=[]
  for part,v in zip(data[0],vv):
   name,rest,*_=part;n=len(rest);ids=np.unique(np.linspace(0,n-1,min(32,n),dtype=int));parts.append({'name':name,'count':n,'positions':v.ravel().tolist(),'gpuIds':ids.tolist(),'rest':rest[ids].ravel().tolist()})
  rows.append({'action':action,'phase':phase,'parts':parts})
(root/'runtime-samples.json').write_text(json.dumps({'rows':rows,'scope':'18 actual native GLB states; all vertices CPU; stratified 32 points/part GPU'},separators=(',',':')))
