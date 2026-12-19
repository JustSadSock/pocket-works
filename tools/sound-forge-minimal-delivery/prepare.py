"""Two new cues only; freeze accepted technical historical archive verbatim."""
import json,hashlib,pathlib,shutil,sys
base,out=map(pathlib.Path,sys.argv[1:]);out.mkdir(exist_ok=False,parents=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):return json.loads(p.read_text())
def put(p,x):p.write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n')
ledger=load(base/'archive-sha256.json')
assert len(ledger)==44 and ledger['historical-ui-comparison.wav']=='b12d11d15605f6d59287d540b97b26152d90c703ca45f97cf368b196629951ac'
assert {str(f.relative_to(base)):sha(f) for f in base.rglob('*') if f.is_file() and f!=base/'archive-sha256.json'}==ledger
shutil.copytree(base,out/'frozen')
old=load(base/'manifest.json')
samples=old['samples']
for s in samples:
 s['path']='frozen/'+s['path']
 assert sha(out/s['path'])==s['sha256']
def sample(id,src,at,dur,gain,band,env,offset=0,modes=None):
 d=dict(id=id,type='sample',source=src,at=at,duration=dur,gain=gain,filter=band,offset=offset,envelope=[[round(x*dur,8),y] for x,y in env])
 if modes:d['modes']=modes
 return d
wood='impactwood-heavy-000';metal='impactmetal-light-003';tin='impacttin-medium-000';slide='drawknife1'
# Denial: arrested movement, then deadened contact, not a descending pitch or success clasp.
denial=[sample('arrested-slide',slide,0,.105,2.0,[380,2600],[[0,0],[.20,.65],[.52,1],[.83,.15],[1,0]],.10),sample('blocked-contact',wood,.067,.09,.25,[130,1700],[[0,0],[.025,1],[.18,.72],[.53,.15],[1,0]])]
# Result: deliberate opening of a wider acoustic gesture, neutral (also loss/draw).
# Recorded metal body, shaped resonant low tail, no pitched melody or victory fanfare.
result=[sample('weight',wood,0,.22,.43,[70,2100],[[0,0],[.013,1],[.2,.76],[.68,.22],[1,0]]),sample('unfold',slide,.115,.29,2.1,[240,2900],[[0,0],[.22,.35],[.47,1],[.85,.24],[1,0]],.07),sample('final-body',metal,.32,.38,.36,[160,2200],[[0,0],[.015,1],[.23,.70],[.65,.28],[1,0]]),sample('body-resonance',tin,.32,.36,.32,[65,1500],[[0,0],[.04,1],[.45,.72],[1,0]],modes=[[155,.095,.65],[247,.055,.23],[371,.035,.12]])]
jobs=[dict(name=id,type='recipe',output=id+'.wav',recipe=dict(version=1,intent=intent,duration=dur,seed=1761,peak=.7,layers=layers)) for id,intent,dur,layers in [('refusal','arrested material gesture; unavailable action',.18,denial),('operation-result','weight and opening, then sustained body; neutral resolution not victory',.72,result)]]
put(out/'manifest.json',dict(version=2,samples=samples,jobs=jobs))
# Exact original sources and full prior recipes remain in frozen/, not repeated.
