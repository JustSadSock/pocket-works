"""Independent final GLB: exact old clip channels, topology, idle contact, inter-key extrema.
No hidden anatomical body, no production admission.
"""
import sys,json,struct,hashlib
from pathlib import Path
import numpy as np,trimesh
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'native-hybrid-study'))
from audit import glb_data,posed,inventory,classify
root=Path(sys.argv[1]);control=Path(sys.argv[2])
def read(p):
 b=p.read_bytes();n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),b[28+n:]
def raw(g,b,i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];return b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
g,b=read(root/'character.glb');old,ob=read(control/'character.glb');assert g['nodes'][:16]==old['nodes'][:16];assert raw(g,b,g['skins'][0]['inverseBindMatrices'])==raw(old,ob,old['skins'][0]['inverseBindMatrices'])
for a,o in zip(g['animations'],old['animations']):
 assert a['name']==o['name'] and a['channels']==o['channels']
 for s,t in zip(a['samplers'],o['samplers']):
  for k in ['input','output']:assert raw(g,b,s[k])==raw(old,ob,t[k])
assert len(g['animations'])==len(old['animations'])==2
data=glb_data(root/'character.glb');orig=glb_data(control/'character.glb');regions=np.array(json.loads((root/'face-regions.json').read_text()));V,F,owner,E,L=inventory(data);assert L.min()>1e-6
top=[]
for name,v,f,*_ in data[0]:
 m=trimesh.Trimesh(v,f,process=False);top.append(dict(name=name,closed=bool(m.is_watertight),winding=bool(m.is_winding_consistent),components=m.body_count,volume=float(m.volume)));assert m.is_watertight and m.is_winding_consistent and m.volume>0
reg={}
for k in sorted(set(regions)):
 f=F[:len(regions)][regions==k];e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);reg[k]=(e,np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1))
# All 193 walk keyframes and all 192 midpoints; Idle 25 keys and 24 midpoints.
# For lower body contact separately sample 385 points, and keep exact original sole IDs.
rows=[]
for a,n in [('idle',48),('walk',384)]:
 for i in range(n+1):
  p=i/n;vs,_=posed(data,a,p);v=np.concatenate(vs);_,pairs=classify(v,F,len(v),len(F));q=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1)/L
  rr={}
  for k,(e,l) in reg.items():
   z=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)/l;rr[k]={'max':float(z.max()),'p95':float(np.sort(z)[int((len(z)-1)*.95)]),'collapsed':int((z<.1).sum())}
  rows.append({'action':a,'phase':p,'self':sum(owner[x]==owner[y] for x,y in pairs),'layer':sum(owner[x]!=owner[y] for x,y in pairs),'pairs':pairs,'max':float(q.max()),'collapsed':int((q<.1).sum()),'regions':rr})
schedule=g['extras']['spec']['contactSchedule'];ids=np.concatenate([x['soleVertices'] for x in schedule['phases'].values()]);assert np.array_equal(data[0][0][1][ids],orig[0][0][1][ids]);rest=posed(data,'rest',0)[0][0][ids];idle=[];ground=schedule['groundY']
for k in range(385):
 v=posed(data,'idle',k/384)[0][0][ids];idle.append({'phase':k/384,'penetrationMm':float(max(0,ground-v[:,1].min())*1000),'verticalMm':float(abs(v[:,1].min()-ground)*1000),'slipMm':float(np.linalg.norm((v-rest)[:,[0,2]],axis=1).max()*1000)})
closure={}
for a in ['idle','walk']:
 v0,p0=posed(data,a,0);v1,p1=posed(data,a,1);delta=p1[0]-p0[0];closure[a]={'rootDeltaM':delta.tolist(),'maxResidualMm':float(max(np.linalg.norm(y-x-delta,axis=1).max() for x,y in zip(v0,v1))*1000)}
gate=all(not r['self'] and not r['layer'] and not r['collapsed'] and r['max']<=1.6 and all(s['max']<=1.6 and s['p95']<=1.15 and not s['collapsed'] for s in r['regions'].values()) for r in rows) and all(x['penetrationMm']<=3 and x['verticalMm']<=10 and x['slipMm']<=10 for x in idle) and all(x['maxResidualMm']<=.5 for x in closure.values())
report={'states':len(rows),'maxima':{k:max(r[k] for r in rows) for k in ['self','layer','max','collapsed']},'regionP95':max(s['p95'] for r in rows for s in r['regions'].values()),'exactClipChannels':True,'topology':top,'idleContact':{k:max(x[k] for x in idle) for k in ['penetrationMm','verticalMm','slipMm']},'closure':closure,'rows':rows,'idleRows':idle,'gate':gate,'bodyCollision':'not applicable — no hidden full anatomy','productionAccepted':False,'scope':'keys and midpoints, discrete only; no blended transitions or accumulated game root motion'}
(root/'extended-audit.json').write_text(json.dumps(report,separators=(',',':'),default=int));print({k:v for k,v in report.items() if k not in ['rows','idleRows']})
if not gate:raise RuntimeError('Extended strict gate rejected')
