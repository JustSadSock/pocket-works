"""Calibrate actual finite recorded attacks; reuse existing piano compiler and compositor."""
import hashlib,json,math,pathlib,shutil,subprocess,sys,tempfile,zipfile,wave
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'sound-forge-showcase'))
from render import unpack,readpcm,REJECT
from transfer import GuitarBank,SafePiano,AssignedZones
from global_author import frames,secs,SR,load,put,sha,require,piano,partitions,operation_path,manifest,invoke,rnd
from language import compile_language
PINS={'transfer.zip':'2e07d809b608b6d8c235b0ef10e4dee167e67551adeeec2c78654570e01e18b5','living.zip':'cff825380f791f0fa7b96f954e94aa2007fa75abe560246a04598ac43dc6aeea','showcase.zip':'40a7aaeabc2cb546fef2a6f8d1fd363cebd56cb27e7e0b56bd41ec49a7b49b31'}
def prepare(archives,root):
    root.mkdir()
    for n,h in PINS.items():require(sha(archives/n)==h,'Archive identity '+n)
    with zipfile.ZipFile(archives/'living.zip') as z:
        for n,h in [('under-the-eaves.wav','4c2c83ce8530803b6621cb13bc7c439c79820e18507e25aa4d987ba0bc038802'),('iron-and-dawn-extended.wav','92009a174adb6d26eca1963d1debccd83a97980d6bc341338f71433ea47bd3da')]:require(hashlib.sha256(z.read(n)).hexdigest()==h,'Frozen master changed')
    with zipfile.ZipFile(archives/'showcase.zip') as z:
        require(hashlib.sha256(z.read('iron-and-dawn.wav')).hexdigest()=='6af6da3c29fcb7346dfb36ff4db4c5772a602a7ce7ba6eff8608fbfde02e4d15','Frozen original changed')
    unpack(archives/'transfer.zip',root/'transfer');t=root/'transfer'
    require(sha(t/'archives'/'practical.zip')=='bdbcd3aa1f3c02c206b8e7734b5bdc4faaea2f58f125c6c141150b3103cbebec','Piano archive mismatch')
    unpack(t/'archives'/'practical.zip',root/'piano')
    p=SafePiano(root/'piano');g=GuitarBank(load(t/'tools'/'sound-forge-transfer'/'source-lock.json'),t/'raw',root/'guitar-admission.json')
    require(len(g.original)==49 and not REJECT.intersection(g.original),'Guitar admission changed')
    return p,g
def attack(x):
    """Separate first sustained signal and energy rise; not a psychoacoustic oracle."""
    x=np.asarray(x,dtype=float);step=48;n=min(len(x)//step,200)
    require(n>=100,'Insufficient attack window')
    env=np.sqrt(np.mean(x[:n*step].reshape(n,step)**2,axis=1))
    peak=float(max(env));require(peak>1e-7,'Silent attack')
    def first(frac):
        hits=np.flatnonzero(np.convolve((env>=peak*frac).astype(int),np.ones(3,dtype=int),mode='valid')==3)
        require(len(hits)>0,'Unresolved attack')
        return int(hits[0]*step)
    return dict(signalFrame=first(.025),attackFrame=first(.50),rise25Frame=first(.25),rise75Frame=first(.75),peakRms=peak,windowMs=n)
def pcm_mono(p):
    with wave.open(str(p),'rb') as w:
        require((w.getnchannels(),w.getsampwidth(),w.getframerate())==(1,2,SR),'Invalid calibration PCM')
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
def request(n,tempo,at=0):
    unit=60/tempo
    return dict(midi=n['midi'],beat=secs(at)/unit,duration=secs(n['holdFrames'])/unit,velocity=n['velocity'],articulation=1,release=n['release'])
def render(score,model,banks,out,window=5):
    pb,gb=banks;notes=compile_language(score,model);out.mkdir();(out/'operations').mkdir();assignment={};ends={};cal={};rows=[]
    # Resolve every note and actual waveform with the existing finite-note compiler BEFORE scheduling operations.
    with tempfile.TemporaryDirectory() as tmp:
        for n in notes:
            m=n['midi'];part=n['part']
            if part=='guitar':
                options=sorted((s for midi,s,l in gb.zones if midi==m and l==n['technique'] and gb.zones[midi,s,l]['id'] not in REJECT),key=lambda s:(s!=n['string'],s))
                options=[s for s in options if ends.get(s,-1)<=n['targetFrame']-frames(.10)]
                require(bool(options),'No playable admitted string '+n['id']);s=options[0];assignment[n['id']]=dict(string=s,layer=n['technique']);adapter=AssignedZones(gb,[n],assignment);z=gb.zones[m,s,n['technique']]
            else:
                require(part=='piano','Unsupported instrument');adapter=pb;z=pb.zone(m,n['velocity'])
            dest=pathlib.Path(tmp)/n['id'];dest.mkdir();(dest/'derived').mkdir()
            req=dict(version=1,kind='piano',duration=secs(n['holdFrames'])+n['release']+.25,seed=0,tempo=score['bpm'],pedal=[],notes=[request(n,score['bpm'])])
            _,_,layers,entries,rr=piano(adapter,req,dest);l=layers[0];r=rr[0];e=entries[l['source']]
            a=pcm_mono(dest/e['path']);length=frames(l['duration']);a=a[:length].copy()
            # Exact existing renderer envelope including the 1ms fade and end guard.
            t=np.arange(len(a))/SR;pts=np.array(l['envelope']);a*=np.interp(t,pts[:,0],pts[:,1])*np.minimum(1,np.minimum(np.arange(len(a))/4,(len(a)-1-np.arange(len(a)))/16))
            key=(e['sha256'],length,tuple(tuple(x) for x in l['envelope']))
            c=cal.get(key)
            if c is None:
                c=attack(a);cal[key]=c
            require(c['attackFrame']<=frames(.10),'Attack compensation exceeds bounded pre-roll')
            start=n['targetFrame']-c['attackFrame'];require(start>=0,'Negative playback')
            n.update(atFrame=start,endFrame=start+length,source=r['source'],rate=r['rate'],derivedSHA256=e['sha256'],originalSHA256=z['sha256'],attack=c)
            if part=='guitar':ends[s]=n['endFrame']
            # preserve full admitted natural waveform and envelope; only move whole event.
            l['id']=n['id'];l['pan']=n['pan'];l['gain']=rnd(l['gain']*n['gain']);n['layer']=l;n['entry']=e;n['path']=dest/e['path']
            rows.append({k:v for k,v in n.items() if k not in ('layer','entry','path') }|dict(playbackFrame=start,signalFrame=start+c['signalFrame'],estimatedAttackFrame=start+c['attackFrame'],uncompensatedAttackFrame=n['targetFrame']+c['attackFrame'],sourceOffsetFrames=z['offsetFrames']))
        ops=[]
        for i,(stem,group) in enumerate(partitions(notes,window)):
            id,dest=operation_path(out,i);start=min(n['atFrame'] for n in group);end=max(n['endFrame'] for n in group)+2;layers=[];entries={}
            require(end<=frames(score['duration']) and end-start<=12*SR,'Tail outside partition')
            for n in group:
                l=dict(n['layer'],at=secs(n['atFrame']-start));e=n['entry']
                if e['id'] in entries:require(entries[e['id']]['sha256']==e['sha256'],'Conflicting source')
                else:shutil.copyfile(n['path'],dest/e['path']);entries[e['id']]=e
                layers.append(l)
            manifest(dest,layers,entries,secs(end-start));ops.append(dict(id=id,stem=stem,atFrame=start,gain=1.65))
        put(out/'score.json',score);put(out/'language.json',model);put(out/'onsets.json',rows);put(out/'assignment.json',assignment);invoke(out,frames(score['duration']),ops)
    return rows
def verify(score,model,out,repeat,alternate):
    rows=load(out/'onsets.json');require(rows==load(repeat/'onsets.json')==load(alternate/'onsets.json'),'Global plan changed')
    a=readpcm(out/'master.wav');r=load(out/'mix-receipt.json');stems={s:readpcm(out/('stem-'+s+'.wav')) for s in r['stems']}
    require(len(a)==2*frames(score['duration']) and np.array_equal(a,sum(stems.values())) and 0<np.max(abs(a))<32768,'Master integrity')
    require(set(stems)=={'piano','guitar'} and all(0<np.max(abs(s))<32768 for s in stems.values()),'Stem integrity')
    for name in ['master.wav']+['stem-'+s+'.wav' for s in stems]:
        require(sha(out/name)==sha(repeat/name),'Non-deterministic');require(np.max(abs(readpcm(out/name)-readpcm(alternate/name)))<=1,'Partition mismatch')
    joint={}
    for n in rows:
        require(n['source'] not in REJECT and n['estimatedAttackFrame']==n['targetFrame'],'Invalid admission/attack alignment')
        if n['joint']:joint.setdefault(n['joint'],[]).append(n)
    require(all(len({n['estimatedAttackFrame'] for n in group})==1 for group in joint.values()),'Joint attack mismatch')
    require(any(n['grooveFrame']!=n['gridFrame'] for n in rows),'No swing')
    require(any(n['targetFrame']!=n['grooveFrame'] for n in rows),'No expression')
    # Report per-phrase stem balance, not a subjective aesthetic metric.
    balance=[];unit=60/score['bpm']
    for p in model['phrases']:
        lo=2*frames(model['leadIn']+p['start']*unit);hi=2*frames(model['leadIn']+p['end']*unit)
        vals={s:float(20*np.log10(max(np.sqrt(np.mean((v[lo:hi]/32768.)**2)),1e-10))) for s,v in stems.items()}
        balance.append(dict(phrase=p['id'],rmsDbfs=vals,leadMinusAccompanimentDb=vals['guitar']-vals['piano']))
    return dict(title=score['title'],seconds=score['duration'],notes=len(rows),jointGroups=len(joint),operations=len(r['operations']),peak=int(np.max(abs(a))),sha256=sha(out/'master.wav'),stems={s:sha(out/('stem-'+s+'.wav')) for s in stems},attackDelayMs={s:[min(n['attack']['attackFrame'] for n in rows if n['part']==s)/48,max(n['attack']['attackFrame'] for n in rows if n['part']==s)/48] for s in stems},balance=balance,deterministic=True,exactStemSum=True,artisticApproval=False)
def main(archives,out):
    out.mkdir();banks=prepare(archives,out/'inputs');score=load(HERE/'score.json');model=load(HERE/'language.json')
    with tempfile.TemporaryDirectory() as t:
        t=pathlib.Path(t);render(score,model,banks,out/'ensemble');render(score,model,banks,t/'repeat');render(score,model,banks,t/'alternate',3.5)
        report=verify(score,model,out/'ensemble',t/'repeat',t/'alternate')
    (out/'review').mkdir();shutil.copyfile(out/'ensemble'/'master.wav',out/'review'/'copper-and-sunlight.wav')
    put(out/'qualification.json',report);print(json.dumps(report,indent=2))
    put(out/'inventory.json',{str(p.relative_to(out)):sha(p) for p in sorted(out.rglob('*')) if p.is_file() and not p.is_relative_to(out/'inputs')})
if __name__=='__main__':main(pathlib.Path(sys.argv[1]).resolve(),pathlib.Path(sys.argv[2]).resolve())
