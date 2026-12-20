"""Separate authored clip adaptation; never mutate archived Cyclic49 or source mesh."""
from lower_depth import *
from copy import deepcopy
import hashlib
from time import perf_counter
start=perf_counter();final=Path(sys.argv[6]);model=json.loads(Path(sys.argv[7]).read_text());data=decode(final);g=deepcopy(data[3]);blob=final.read_bytes();njson=struct.unpack_from('<I',blob,12)[0];binary=bytearray(blob[28+njson:]);original=bytes(binary);ground=float(model['spec']['groundY']);stride=float(model['spec']['gaitStride']);duty=float(model['spec']['gaitDuty'])
assert [a['name'] for a in g['animations']]==['idle','walk']
def rd(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];return np.frombuffer(binary,dtype='<f4',count=a['count']*{'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1).copy()
def append(v):
 a=np.asarray(v,dtype='<f4');binary.extend(b'\0'*(-len(binary)%4));off=len(binary);binary.extend(a.tobytes());g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':a.nbytes});g['accessors'].append({'bufferView':len(g['bufferViews'])-1,'componentType':5126,'count':len(a),'type':'VEC3'});return len(g['accessors'])-1
boots=['boot L','boot R'];regions={}
for name in boots:
 v,f,j,w=data[0][name];bottom=np.min(v[:,1]);ids=np.where(v[:,1]<=bottom+.003)[0];z=v[ids,2];regions[name]={'heel':ids[z<=np.quantile(z,.33)],'toe':ids[z>=np.quantile(z,.67)],'sole':ids};assert all(len(a)>0 for a in regions[name].values())
phases=np.arange(385)/384;poses={};offset={}
for action in ['idle','walk']:
 poses[action]=[{n:posed(data,n,action,float(p)) for n in boots} for p in phases];lo=min(v[:,1].min() for row in poses[action] for v in row.values());offset[action]=max(0.,ground-lo-.001)
 for source in list(data[3]['animations']):
  if source['name']!=action:continue
  a=deepcopy(source);a['name']='artisan-'+action+'-sole-lift-v1';changed=[]
  for c in a['channels']:
   node=c['target']['node'];path=c['target']['path']
   if path=='translation' and node in [0]+[x['node'] for x in g['extras']['rigidSurfaceStudy']['groups']]:
    sm=a['samplers'][c['sampler']];values=rd(sm['output']);values[:,1]+=offset[action];sm['output']=append(values);changed.append(node)
  assert set(changed)=={0,*[x['node'] for x in g['extras']['rigidSurfaceStudy']['groups']]};g['animations'].append(a)
g['extras']['artisanMotionStudy']={'sourceSha256':hashlib.sha256(blob).hexdigest(),'groundY':ground,'offsetMetres':offset,'scope':'constant vertical global clip-local shift; no contact qualification, no crossfade/accumulated game motion claim','productionAdmission':False};g['buffers'][0]['byteLength']=len(binary);js=json.dumps(g,separators=(',',':'),allow_nan=False).encode();js+=b' '*(-len(js)%4);new=struct.pack('<III',0x46546c67,2,28+len(js)+len(binary))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(binary),0x004e4942)+binary;path=out/'artisan-motion-study.glb';path.write_bytes(new)
nb=path.read_bytes();n=struct.unpack_from('<I',nb,12)[0];ng=json.loads(nb[20:20+n]);nr=nb[28+n:];assert nr[:len(original)]==original and ng['nodes']==data[3]['nodes'] and ng['meshes']==data[3]['meshes'] and ng['animations'][:2]==data[3]['animations']
def read_new(i):
 a=ng['accessors'][i];v=ng['bufferViews'][a['bufferView']];return np.frombuffer(nr,dtype='<f4',count=a['count']*{'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1).astype(float)
actual={}
for a,old in zip(ng['animations'][2:],ng['animations'][:2]):
 tracks={}
 for c,orig in zip(a['channels'],old['channels']):
  assert c==orig
  sm=a['samplers'][c['sampler']];os=old['samplers'][orig['sampler']];assert sm['input']==os['input']
  if sm==os:continue
  assert c['target']['path']=='translation';v=read_new(sm['output'])-read_new(os['output']);assert np.max(abs(v[:,[0,2]]))==0 and np.max(abs(v[:,1]-offset[old['name']]))<2e-7;tracks[c['target']['node']]=(read_new(sm['input']).ravel(),v[:,1])
 actual[old['name']]=tracks
rows=[];maxima={}
for action in ['idle','walk']:
 for variant in ['original','adapted']:
  maxpen=0.;maxvertical=0.;maxdrift=0.;maxfloat=0.;anchors={};areas=[];max_foot_diff=0.
  for cycle in range(3):
   for k,p in enumerate(phases[:385 if cycle==2 else 384]):
    root_ts,root_values=actual[action][0];dy=0. if variant=='original' else float(np.interp(p*root_ts[-1],root_ts,root_values))
    for node,(ts,vals) in actual[action].items():max_foot_diff=max(max_foot_diff,abs(float(np.interp(p*ts[-1],ts,vals))-float(np.interp(p*root_ts[-1],root_ts,root_values))))
    for i,name in enumerate(boots):
     v=poses[action][k][name].copy();v[:,1]+=dy;v[:,2]+=cycle*stride if action=='walk' else 0.;delta=float(v[:,1].min()-ground);maxpen=max(maxpen,-delta*1000);stance=action=='idle' or (float(p)-i*.5)%1<duty
     if stance:maxfloat=max(maxfloat,max(0,delta)*1000);maxvertical=max(maxvertical,abs(delta)*1000)
     row={'action':action,'variant':variant,'cycle':cycle,'phase':float(p),'part':name,'stanceProxy':stance,'groundDeltaMm':delta*1000}
     for region in ['heel','toe']:
      ids=regions[name][region];low=float(v[ids,1].min()-ground);center=v[ids].mean(0);key=(name,region);active=stance and low<=.010
      if active:
       anchors.setdefault(key,center.copy());drift=float(np.linalg.norm((center-anchors[key])[[0,2]])*1000);maxdrift=max(maxdrift,drift)
      else:anchors.pop(key,None);drift=None
      row[region]={'minGroundDeltaMm':low*1000,'activeProxy':active,'driftMm':drift}
     vv=v[data[0][name][1]];flat=(vv[:,:,1].min(1)>=ground-.003)&(vv[:,:,1].max(1)<=ground+.003);footprint=np.abs(np.cross(vv[:,1]-vv[:,0],vv[:,2]-vv[:,0])[:,1])/2;row['nearGroundProjectedTriangleAreaCm2']=float(footprint[flat].sum()*1e4);areas.append(row['nearGroundProjectedTriangleAreaCm2']);rows.append(row)
  maxima[action+'-'+variant]={'penetrationMm':maxpen,'stanceMinVerticalErrorMm':maxvertical,'stanceFloatMm':maxfloat,'heelToeProxyDriftMm':maxdrift,'maxProjectedNearGroundTriangleAreaCm2':max(areas),'rigidRootTranslationDifferenceMm':max_foot_diff*1000,'proxyGate':maxpen<=3 and maxvertical<=10 and maxdrift<=10}
report={'sourceSha256':hashlib.sha256(blob).hexdigest(),'outputSha256':hashlib.sha256(new).hexdigest(),'offsetMm':{k:v*1000 for k,v in offset.items()},'groundY':ground,'stride':stride,'duty':duty,'samplesPerCycle':385,'cycles':3,'maxima':maxima,'rows':rows,'limits':'gait-duty proxy and sole-region geometry, not frozen source heel/toe schedule; projected sum may double-count overlapping sole layers, not force-plate area. No formal contact gate. Global translation preserves relative geometry up to float32 error; original clips retained; no crossfade or game root motion.','seconds':perf_counter()-start,'qualified':False};(out/'motion-study.json').write_text(json.dumps(report,separators=(',',':'),allow_nan=False));print(json.dumps({k:v for k,v in report.items() if k!='rows'},indent=2))
