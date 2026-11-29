"""Independent new-resource topology and full key/midpoint audit; no frozen scalp or joint assumptions."""
import sys,json,struct,hashlib
from pathlib import Path
import numpy as np,trimesh
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'native-hybrid-study'))
from audit import glb_data,posed,inventory,classify
root=Path(sys.argv[1]);control=Path(sys.argv[2])
data=glb_data(root/'character.glb')
regions=np.array(json.loads((root/'face-regions.json').read_text()))
V,F,owner,E,L=inventory(data);assert L.min()>1e-6
assert len(regions)==len(data[0][0][2])
top=[]
for name,v,f,j,w,*_ in data[0]:
 mesh=trimesh.Trimesh(v,f,process=False)
 edges,c=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0,return_counts=True)
 r=dict(name=name,closed=bool(mesh.is_watertight),winding=bool(mesh.is_winding_consistent),components=mesh.body_count,volume=float(mesh.volume),boundaryEdges=int((c==1).sum()),nonmanifold=int((c>2).sum()),zeroFaces=int((mesh.area_faces<1e-12).sum()))
 assert r['closed'] and r['winding'] and r['volume']>0 and r['components']==1 and not r['nonmanifold'] and not r['zeroFaces']
 top.append(r)
b=(root/'character.glb').read_bytes();n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n])
# Independently compare actual native joint/channel bytes, not only model JSON.
def document(path):
 b=path.read_bytes();n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),b[28+n:]
def raw(doc,blob,i):
 a=doc['accessors'][i];view=doc['bufferViews'][a['bufferView']];return blob[view.get('byteOffset',0):view.get('byteOffset',0)+view['byteLength']]
g,blob=document(root/'character.glb');old,oldblob=document(control/'character.glb')
assert g['skins'][0]['joints']==old['skins'][0]['joints']
for i in g['skins'][0]['joints']:assert g['nodes'][i]==old['nodes'][i]
assert raw(g,blob,g['skins'][0]['inverseBindMatrices'])==raw(old,oldblob,old['skins'][0]['inverseBindMatrices'])
assert len(g['animations'])==len(old['animations'])==2
for a,b in zip(g['animations'],old['animations']):
 assert a['name']==b['name'] and a['channels']==b['channels'] and len(a['samplers'])==len(b['samplers'])
 for s,t in zip(a['samplers'],b['samplers']):
  assert s.get('interpolation','LINEAR')==t.get('interpolation','LINEAR')
  for k in ['input','output']:assert raw(g,blob,s[k])==raw(old,oldblob,t[k])
reg={}
for k in sorted(set(regions)):
 f=F[:len(regions)][regions==k];e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);reg[k]=(e,np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1))
# All 193 walk keyframes and all 192 midpoints; Idle 25 keys and 24 midpoints.
# For lower body contact separately sample 385 points, and keep exact original sole IDs.
rows=[]
for a,n in [('idle',96),('walk',768)]:
 for i in range(n+1):
  p=i/n;vs,_=posed(data,a,p);v=np.concatenate(vs);_,pairs=classify(v,F,len(v),len(F));q=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1)/L
  rr={}
  for k,(e,l) in reg.items():
   z=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)/l;rr[k]={'max':float(z.max()),'p95':float(np.sort(z)[int((len(z)-1)*.95)]),'collapsed':int((z<.1).sum())}
  rows.append({'action':a,'phase':p,'self':sum(owner[x]==owner[y] for x,y in pairs),'layer':sum(owner[x]!=owner[y] for x,y in pairs),'pairs':pairs,'max':float(q.max()),'collapsed':int((q<.1).sum()),'regions':rr})
schedule=g['extras']['spec']['contactSchedule'];ids=np.concatenate([x['soleVertices'] for x in schedule['phases'].values()]);assert np.array_equal(data[0][0][1][ids],glb_data(control/'character.glb')[0][0][1][ids]);rest=posed(data,'rest',0)[0][0][ids];idle=[];ground=schedule['groundY']
for k in range(385):
 v=posed(data,'idle',k/384)[0][0][ids];idle.append({'phase':k/384,'penetrationMm':float(max(0,ground-v[:,1].min())*1000),'verticalMm':float(abs(v[:,1].min()-ground)*1000),'slipMm':float(np.linalg.norm((v-rest)[:,[0,2]],axis=1).max()*1000)})
closure={}
for a in ['idle','walk']:
 v0,p0=posed(data,a,0);v1,p1=posed(data,a,1);delta=p1[0]-p0[0];closure[a]={'rootDeltaM':delta.tolist(),'maxResidualMm':float(max(np.linalg.norm(y-x-delta,axis=1).max() for x,y in zip(v0,v1))*1000)}
gate=all(not r['self'] and not r['layer'] and not r['collapsed'] and r['max']<=1.6 and all(s['max']<=1.6 and s['p95']<=1.15 and not s['collapsed'] for s in r['regions'].values()) for r in rows) and all(x['penetrationMm']<=3 and x['verticalMm']<=10 and x['slipMm']<=10 for x in idle) and all(x['maxResidualMm']<=.5 for x in closure.values())
report={'states':len(rows),'maxima':{k:max(r[k] for r in rows) for k in ['self','layer','max','collapsed']},'regionP95':max(s['p95'] for r in rows for s in r['regions'].values()),'worstRegion':max((s['p95'],r['action'],r['phase'],k) for r in rows for k,s in r['regions'].items()),'originalMerchantMotionByteIdentical':True,'original434StatesIncluded':True,'additionalQuarterKeyStates':432,'topology':top,'idleContact':{k:max(x[k] for x in idle) for k in ['penetrationMm','verticalMm','slipMm']},'closure':closure,'rows':rows,'idleRows':idle,'gate':gate,'bodyCollision':'not applicable — no hidden full anatomy','productionAccepted':False,'scope':'866 discrete key/quarter/midpoint states; all original 434 included; not an analytic extremum or continuous collision proof; no blended transitions or accumulated game root motion'}
(root/'extended-audit.json').write_text(json.dumps(report,separators=(',',':'),default=int));print({k:v for k,v in report.items() if k not in ['rows','idleRows']})
if not gate:raise RuntimeError('Extended strict gate rejected')
