"""Build explicit historical UI authoring recipes from immutable qualified Foley.
No claim that the sources document literal medieval objects."""
import pathlib,sys,json,hashlib,shutil
ac,ui,rt,out=map(pathlib.Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=False)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):return json.loads(p.read_text())
def put(p,x):p.write_text(json.dumps(x,indent=2)+'\n')
def checked(base,n,ledger,dest):
 p=base/n;assert sha(p)==ledger[n],n;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dest)
al=load(ac/'archive-sha256.json');ul=load(ui/'archive-sha256.json');rights=load(ac/'sources.json')['sources'];samples=[]
for name in ['impactWood_heavy_000','impactMetal_light_003','impactTin_medium_000','drawKnife1']:
 n='originals/'+name+'.ogg';p=out/'sources'/pathlib.Path(n).name;checked(ac,n,al,p)
 q=next(x for x in rights if x['id']==name);data=p.read_bytes();assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==q['gitBlob'];assert q['license']=='CC0-1.0'
 samples.append(dict(id=name.lower().replace('_','-'),path=str(p.relative_to(out)),sha256=sha(p),creator=q['creator'],license=q['license'],sourceUrl=q['sourceUrl'],rightsEvidence='Archived sources.json CC0 declaration; original OGG and Git blob match; chain of title not independently cleared',title=q['event'],provenance=q['mirror'],tags=[q['group'],'foley'],redistribution=True))
put(out/'source-receipts.json',[x for x in rights if x['id'].lower().replace('_','-') in {s['id'] for s in samples}])
# Each event is a distinct material gesture; shared sample/envelope/filter primitives.
def layer(id,source,at,dur,gain,filter,env,offset=0):
 return dict(id=id,type='sample',source=source,at=at,duration=dur,gain=gain,filter=filter,offset=offset,envelope=[[round(t*dur,8),v] for t,v in env])
def noise(id,at,dur,gain,band,env):
 return dict(id=id,type='noise',at=at,duration=dur,gain=gain,band=band,envelope=[[round(t*dur,8),v] for t,v in env])
wood='impactwood-heavy-000';metal='impactmetal-light-003';tin='impacttin-medium-000';slide='drawknife1'
fast=[[0,0],[.018,1],[.18,.78],[.55,.20],[1,0]]
settle=[[0,0],[.012,1],[.28,.72],[.65,.22],[1,0]]
sweep=[[0,0],[.22,.40],[.50,1],[.78,.35],[1,0]]
designs=[
 dict(id='field-select',game='Banners of War',baseline='select',event='command-roster-apply / regiment selection',frequency='frequent',importance='low',gesture='short tactile contact, no pitch cue',material='muted wood and brief fabric-like friction',duration=.12,layers=[layer('touch',wood,0,.095,.25,[180,2700],fast),noise('friction',.012,.065,.014,[600,2100],sweep)]),
 dict(id='field-order',game='Banners of War',baseline='confirm',event='confirm / commitRound after validation',frequency='once per confirmed round',importance='high',gesture='firm contact then tiny clasp settle',material='wood block and restrained metal latch',duration=.24,layers=[layer('seat',wood,0,.16,.47,[80,3400],settle),layer('latch',metal,.055,.13,.17,[400,4700],fast),layer('settle',tin,.128,.09,.10,[250,2900],fast)]),
 dict(id='council-folio',game='Crown & Marches',baseline='drawer',event='folio / tab panel opening',frequency='frequent',importance='low',gesture='soft motion with late stop',material='quiet filtered recorded friction, soft contact; not literal parchment',duration=.38,layers=[layer('motion',slide,0,.30,1.9,[330,2600],sweep,.015),noise('paper-air',.022,.25,.026,[500,2600],sweep),layer('seat',wood,.296,.084,.12,[140,1900],fast)]),
 dict(id='council-seal',game='Crown & Marches',baseline='confirm',event='successful treaty or paid construction, not all clicks',frequency='infrequent',importance='high',gesture='small weight placed, then pressure settles',material='rounded wood contact, subdued tin weight',duration=.29,layers=[layer('press',wood,.025,.20,.37,[70,2200],settle),layer('weight',tin,.089,.15,.15,[110,2800],settle)])]
jobs=[]
for d in designs:
 for control in [False,True]:
  factor=1.25 if control else 1; name=d['id']+('-control' if control else '')
  layers=json.loads(json.dumps(d['layers']))
  for l in layers:
   l['at']=round(l['at']*factor,8);l['duration']=round(l['duration']*factor,8);l['envelope']=[[round(t*factor,8),v] for t,v in l['envelope']]
   if control:
    l['gain']*=.72
    for k in ['filter','band']:
     if k in l:l[k]=[round(v*.82) for v in l[k]]
  jobs.append(dict(name=name,type='recipe',output=name+'.wav',recipe=dict(version=1,intent=d['gesture']+'; '+d['material'],duration=round(d['duration']*factor,8),seed=1743,peak=.7,layers=layers)))
 put(out/('design-'+d['id']+'.json'),{k:v for k,v in d.items() if k!='layers'})
 checked(ui,d['baseline']+'.wav',ul,out/('baseline-'+d['id']+'.wav'))
put(out/'manifest.json',dict(version=2,samples=samples,jobs=jobs))
rr=load(rt/'report.json');checked(rt,'rain.wav',rr['sourceHashes'],out/'rain.wav')
put(out/'rain-receipt.json',rr)
for n in ['virtual-audio.js','spatial-audio.js','continuous-audio.js','sound-family.js','score-director.js','music-ducking.js']:
 checked(ui,n,ul,out/n)
