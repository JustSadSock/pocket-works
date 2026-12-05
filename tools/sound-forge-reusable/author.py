"""Offline compiler for caller-authored recorded events and piano scores.
Emits existing Manifest v2 jobs, not a renderer. Never imports prepare.py."""
import hashlib, json, math, pathlib, random, shutil, subprocess, sys, wave
import numpy as np

SR=48000
GOLDEN={'movement-audition.wav':'99e9d39f9c9b4572df5660bd70fe4723a79251dfcd0e3107d811adc29346322c',
        'lamplight.wav':'48d4f756a4339a5f885899efabc5d8bb010215e06b27a7c5ee5ee547e2f27406'}
REV='28092772094b2d9f1148d84cea97f4545b8c687d'
def fail(message): raise ValueError(message)
def require(test,message):
    if not test: fail(message)
def num(v,lo,hi,name):
    require(type(v) in (int,float) and math.isfinite(v) and lo<=v<=hi,'Invalid '+name)
    return v
def integer(v,lo,hi,name):
    require(type(v) is int,'Invalid '+name)
    return num(v,lo,hi,name)
def obj(v,required,optional=()):
    require(type(v) is dict and set(required)<=set(v) and not set(v)-set(required)-set(optional),'Invalid object fields: '+str(required))
    return v
def arr(v,lo,hi,name):
    require(type(v) is list and lo<=len(v)<=hi,'Invalid '+name)
    return v
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def gitblob(p):
    b=p.read_bytes();return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def local(root,name):
    require(type(name) is str and '\\' not in name and all(s not in ('','.','..') for s in name.split('/')),'Invalid dependency path')
    p=(root/name).resolve()
    require(p.is_relative_to(root) and p.is_file() and p.stat().st_size<=64*1024*1024,'Invalid dependency file')
    return p
def load(p):return json.loads(p.read_text())
def put(p,x):p.write_text(json.dumps(x,indent=2,allow_nan=False)+'\n')
def rnd(v):return round(v,6)
class Pack:
    def __init__(self,root):
        self.root=pathlib.Path(root).resolve()
        ledger=load(self.root/'archive-sha256.json')
        require(len(ledger)==72,'Unexpected frozen archive inventory')
        require(set(ledger)=={str(p.relative_to(self.root)) for p in self.root.rglob('*') if p.is_file() and p.name!='archive-sha256.json'},'Archive inventory mismatch')
        for name,digest in ledger.items():require(sha(local(self.root,name))==digest,'Archive hash mismatch: '+name)
        for name,digest in GOLDEN.items():require(sha(local(self.root,name))==digest,'Accepted master changed')
        self.catalog={e['id']:e for e in load(self.root/'manifest.json')['samples']}
        self.sources={e['id']:e for e in load(self.root/'source-receipts.json')}
        require(len(self.sources)==23 and len(self.catalog)==25,'Wrong source inventory')
        for e in self.catalog.values():
            require(e['redistribution'] is True and e['license'] in ('CC0-1.0','public-domain') and e['provenance'] in self.sources and sha(local(self.root,e['path']))==e['sha256'],'Invalid catalog entry')
        for e in self.sources.values():
            p=local(self.root,e['path']);require(sha(p)==e['sha256'],'Original hash mismatch')
            if 'gitBlob' in e:require(e['revision']==REV and e['license']=='CC0-1.0' and gitblob(p)==e['gitBlob'],'Piano source mismatch')
            else:require(e['license']=='public-domain' and hashlib.sha1(p.read_bytes()).hexdigest()==e['archiveSHA1'] and p.stat().st_size==e['archiveBytes'],'Field source mismatch')
        require(gitblob(local(self.root,'originals/LICENSE'))=='670154e3538863b2d9891fd5483160fbdfc89164','CC0 license mismatch')
    def sample_file(self,entry):
        return local(self.root,entry['path'])
    def contacts(self,material,interaction):
        # Source tags describe actual recorded interaction, never infer material from a scene name.
        return sorted([e for e in self.catalog.values() if material in e['tags'] and interaction in e['tags']],key=lambda e:e['id'])
    def zone(self,midi,velocity):
        layer=1 if velocity<=60 else 2 if velocity<=110 else 3
        zones=[e for e in self.sources.values() if e.get('layer')==layer]
        z=min(zones,key=lambda e:(abs(e['root']-midi),e['root']))
        require(abs(z['root']-midi)<=2,'Note outside qualified pitch coverage')
        return z

def acoustic(pack,config,*,max_contact=.38,preserve_gesture=False):
    obj(config,['version','kind','duration','seed','sources','events','context'])
    duration=num(config['duration'],.08,12,'duration');seed=integer(config['seed'],0,2**32-1,'seed')
    c=obj(config['context'],['absorption','reflectionDelay','reflectionGain'])
    absorb=num(c['absorption'],0,1,'absorption');delay=num(c['reflectionDelay'],.001,.2,'reflection delay');wet=num(c['reflectionGain'],0,.5,'reflection gain')
    actors={}
    for s in arr(config['sources'],1,16,'sources'):
        obj(s,['id','x','y','gain'])
        k=s['id'];require(type(k) is str and 0<len(k)<=64 and k not in actors,'Invalid/duplicate source id')
        actors[k]=(num(s['x'],-100,100,'x'),num(s['y'],-100,100,'y'),num(s['gain'],.01,1,'source gain'))
    rng=random.Random(seed);last={};layers=[];receipts=[];entries={}
    for i,e in enumerate(arr(config['events'],1,32,'events')):
        obj(e,['source','at','duration','material','interaction','intensity','variation'],['x','y','semantic'])
        require(type(e['source']) is str and e['source'] in actors,'Unknown source')
        require(type(e['material']) is str and type(e['interaction']) is str,'Invalid material/interaction')
        bank=pack.contacts(e['material'],e['interaction'],e['semantic']) if 'semantic' in e else pack.contacts(e['material'],e['interaction']);require(bool(bank),'No qualified recording for interaction/material')
        at=num(e['at'],0,duration-.001,'event time');length=num(e['duration'],.025,min(max_contact,duration-at),'contact duration')
        intensity=num(e['intensity'],.01,1,'intensity');variation=num(e['variation'],0,1,'variation')
        x,y,level=actors[e['source']];x=num(e.get('x',x),-100,100,'event x');y=num(e.get('y',y),-100,100,'event y')
        key=(e['source'],e['material'],e['interaction']);candidates=[v for v in bank if v['id']!=last.get(key)] or bank
        take=rng.choice(candidates) if variation else candidates[0];last[key]=take['id'];entries[take['id']]=take
        distance=math.hypot(x,y);pan=x/max(1,distance)
        gain=(.42+.58*intensity)*level/(1+distance/4)*(1+variation*rng.uniform(-.12,.12))
        cutoff=max(400,9500/(1+distance/8)*(1-.75*absorb))
        layer=dict(id='event-'+str(i),type='sample',source=take['id'],at=rnd(at),duration=rnd(length),gain=rnd(gain),pan=rnd(pan),filter=[75,rnd(cutoff)],envelope=[[0,0],[.005,1],[rnd(max(.006,length-.025) if preserve_gesture else length*.7),1],[rnd(length),0]])
        if wet:layer['delay']=dict(seconds=delay,gain=wet)
        layers.append(layer);receipts.append(dict(event=e,take=take['id'],distance=distance,gain=gain,pan=pan,cutoff=cutoff,**({'semantic':take['semantic']} if 'semantic' in take else {})))
    return duration,seed,layers,entries,receipts

def piano(pack,config,out):
    obj(config,['version','kind','duration','seed','tempo','notes','pedal'])
    duration=num(config['duration'],.08,12,'duration');seed=integer(config['seed'],0,2**32-1,'seed')
    beat=60/num(config['tempo'],20,300,'tempo')
    pedals=[];previous=-1
    for p in arr(config['pedal'],0,32,'pedal intervals'):
        arr(p,2,2,'pedal interval');a=num(p[0],0,duration/beat,'pedal down');b=num(p[1],a,duration/beat,'pedal up')
        require(a<b and a>=previous,'Overlapping or reversed pedal');pedals.append((a,b));previous=b
    layers=[];entries={};receipts=[];cache={}
    for i,n in enumerate(arr(config['notes'],1,32,'notes')):
        obj(n,['midi','beat','duration','velocity','articulation','release'])
        m=integer(n['midi'],0,127,'MIDI note');v=integer(n['velocity'],1,127,'velocity')
        at=num(n['beat'],0,duration/beat,'note start')*beat
        hold=num(n['duration'],.02,32,'key duration')*num(n['articulation'],.1,1.5,'articulation')*beat
        release=num(n['release'],.02,1.5,'release seconds');off=at+hold
        require(off<duration and off+release<=duration+1e-8,'Note or release outside score')
        pedaloff=max([off]+[up*beat for down,up in pedals if down*beat<=off<up*beat])
        require(pedaloff+release<=duration+1e-8,'Pedal release outside score')
        z=pack.zone(m,v);key=(m,z['root'],z['layer']);id='key-%s-%s-%s'%key
        if key not in cache:
            rate=2**((m-z['measuredMidi'])/12)
            if hasattr(pack,'decode_piano'):
                a=pack.decode_piano(z,rate)
            else:
                b=subprocess.check_output(['sox','-R',str(local(pack.root,z['path'])),'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r',str(SR),'-','speed',str(rate),'rate',str(SR)])
                a=np.frombuffer(b,'<f4').astype(np.float64)
            a=a[round(z['offsetFrames']/rate):][:SR*12]
            require(len(a)>=round(.22*SR) and np.isfinite(a).all() and np.max(abs(a))>0,'Invalid piano decode')
            g=min(.20/np.max(abs(a)),.05/max(np.sqrt(np.mean(a[:round(.22*SR)]**2)),1e-9));a*=g
            p=out/'derived'/(id+'.wav')
            with wave.open(str(p),'wb') as w:w.setparams((1,2,SR,0,'NONE','not compressed'));w.writeframes(np.rint(a*32767).astype('<i2').tobytes())
            entries[id]=dict(id=id,path='derived/'+p.name,sha256=sha(p),creator=z['creator'],license=z['license'],sourceUrl=z['sourceUrl'],rightsEvidence='Frozen practical archive CC0 and exact original Git blob; offline calibrated playback-rate conversion',title='Recorded upright piano '+str(m),provenance=z['id'],tags=['piano',str(z['layer'])],redistribution=True)
            cache[key]=(len(a)/SR,rate,float(g))
        available,rate,g=cache[key]
        length=rnd(min(available,pedaloff-at+release,duration-at));cut=rnd(min(pedaloff-at,length-.005))
        require(cut>.001 and length>cut,'Invalid effective note duration')
        layers.append(dict(id='note-'+str(i),type='sample',source=id,at=rnd(at),duration=length,gain=rnd(.35+1.05*(v/127)**1.6),pan=rnd(max(-.35,min(.35,(m-63)/45))),envelope=[[0,0],[.001,1],[cut,1],[length,0]]))
        receipts.append(dict(note=n,source=z['id'],root=z['root'],layer=z['layer'],keyOff=off,pedalOff=pedaloff,rate=rate,calibrationGain=g,sample=id,duration=length))
    return duration,seed,layers,entries,receipts

def compile_authoring(pack,config,out):
    require(type(config) is dict and config.get('version')==1 and config.get('kind') in ('acoustic','piano'),'Unsupported authoring input')
    out=pathlib.Path(out).resolve();require(not out.exists() and not out.is_relative_to(pack.root),'Output must be new and outside source pack')
    out.mkdir(parents=True);(out/'derived').mkdir()
    try:
        if config['kind']=='acoustic':
            duration,seed,layers,entries,receipts=acoustic(pack,config)
            for e in entries.values():shutil.copyfile(pack.sample_file(e),out/e['path'])
        else:duration,seed,layers,entries,receipts=piano(pack,config,out)
        recipe=dict(version=1,intent='Caller-authored recorded '+config['kind']+'; research only',duration=duration,seed=seed,peak=.82,layers=layers)
        put(out/'manifest.json',dict(version=2,samples=list(entries.values()),jobs=[dict(name='authored',type='recipe',output='authored.wav',recipe=recipe)]))
        put(out/'request.json',config);put(out/'receipts.json',dict(scope='Research only; no physical calibration, production or artistic admission',events=receipts,sources=[pack.sources[k] for k in sorted({e['provenance'] for e in entries.values()})],frozenMasters=GOLDEN))
    except Exception:
        shutil.rmtree(out);raise

if __name__=='__main__':
    if len(sys.argv)!=4:raise SystemExit('Usage: author.py FROZEN_PACK REQUEST_JSON NEW_OUTPUT')
    request=pathlib.Path(sys.argv[2]);require(request.stat().st_size<=128*1024,'Request too large')
    compile_authoring(Pack(sys.argv[1]),load(request),sys.argv[3])
