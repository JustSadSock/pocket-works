"""Four original miniatures, existing finite sample author + programmable synthesis + timeline mixer."""
import hashlib,json,math,pathlib,shutil,subprocess,sys,zipfile,wave
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'sound-forge-transfer'))
from transfer import GuitarBank,SafePiano,AssignedZones,verify_bytes
from global_author import frames,secs,SR,load,put,sha,require,local,piano,rnd,partitions,operation_path,manifest
from source_pack import safe_decode,write_mono
from author import gitblob
PINS={'transfer.zip':'2e07d809b608b6d8c235b0ef10e4dee167e67551adeeec2c78654570e01e18b5','dynamics.zip':'be4e12852647bbaecc58d6d0bd3158f67a7b9cc134571893e8b3b5944ae05450','historical.zip':'8632a01c37f4a8943b2cff1478b2b8d34a774bbe2b57f0a15b8733dcd04c7b6c','accepted.zip':'3433cc0832bab780e2e42b4f920adef6a08dd5171539f0e45fcb4e13c535d31b'}
REJECT={'g-6-71-1','g-6-74-1'}
def unpack(p,d):
    d.mkdir()
    with zipfile.ZipFile(p) as z:
        for f in z.infolist():
            require(not pathlib.PurePosixPath(f.filename).is_absolute() and '..' not in pathlib.PurePosixPath(f.filename).parts,'Unsafe archive')
        z.extractall(d)
def sources(root,archive):
    for name,digest in PINS.items():require(sha(archive/name)==digest,'Pinned archive mismatch '+name)
    with zipfile.ZipFile(archive/'accepted.zip') as z:
        for name,digest in [('review-doorway.wav','c7a117d125f9b1cf956734cbb1ab3189d848fc29fb13943548fa44291f58edd0'),('review-light-falls.wav','860e3e54a52474efdccdfe10b20ec24e9f933b7fab91b590229dac131c550cd3')]:
            require(hashlib.sha256(z.read(name)).hexdigest()==digest,'Frozen master changed')
    unpack(archive/'transfer.zip',root/'transfer');t=root/'transfer'
    require(sha(t/'archives'/'practical.zip')=='bdbcd3aa1f3c02c206b8e7734b5bdc4faaea2f58f125c6c141150b3103cbebec','Frozen piano archive mismatch')
    unpack(t/'archives'/'practical.zip',root/'practical')
    pianoBank=SafePiano(root/'practical')
    guitar=GuitarBank(load(t/'tools'/'sound-forge-transfer'/'source-lock.json'),t/'raw',root/'guitar-admission.json')
    require(len(guitar.original)==49 and not REJECT.intersection(guitar.original),'Guitar admission changed')
    unpack(archive/'dynamics.zip',root/'dynamics');unpack(archive/'historical.zip',root/'historical')
    bank=root/'bank';bank.mkdir();pool={}
    def admit(inst,z,src,meta,blob):
        require(sha(src)==meta['sha256'] and gitblob(src)==blob,'Source identity mismatch')
        require(meta['license']=='CC0-1.0' and meta['approval']=='research-only','Wrong admission scope')
        p=bank/(z['id']+'.wav');shutil.copyfile(src,p);x,diag=safe_decode(p)
        off=z.get('offsetFrames',0);a=x[off:]
        require(len(a)>SR*.20 and np.max(abs(a))>1e-8,'Unusable recording')
        if not off:
            onset=np.flatnonzero(abs(a)>max(abs(a))*.025);off=max(0,int(onset[0])-120)
        entry=dict(z,creator=meta['creator'],license=meta['license'],sourceUrl=meta['sourceUrl'],sha256=meta['sha256'],gitBlob=blob,path=p.name,offsetFrames=off,ingest=diag,approval='research-only')
        pool.setdefault(inst,[]).append(entry)
    dr=root/'dynamics';catalog={e['id']:e for e in load(dr/'library/index.json')['entries']}
    for z in load(dr/'metrics.json')['zones']:
        if z['instrument'] not in ('horn','trumpet') or z['articulation']!='sustain':continue
        c=catalog[z['id']];require(abs(z['expectedMidi']-z['measuredMidi'])<=.75,'Archived pitch invalid')
        admit(z['instrument'],z,dr/'library'/c['path'],c,c['pin']['blob'])
    hr=root/'historical';m=load(hr/'metrics.json');require(m['license']['spdx']=='CC0-1.0' and sha(hr/'LICENSE')==m['license']['sha256'],'Historical license mismatch')
    for a in m['admissions']:
        pin=a['pin'];s=a['source'];z=a['receipt'];id=pin['id']
        inst='recorder' if id.startswith('wind-') else 'harp' if id.startswith('harp-') else 'drum' if id.startswith('drum-') else None
        if not inst:continue
        meta=dict(sha256=s['sha256'],license='CC0-1.0',approval='research-only',creator='Versilian Studios / VCSL contributors',sourceUrl=s['url'])
        admit(inst,dict(z,id=id,velocity=z.get('velocity',.65)),hr/s['file'],meta,s['blob'])
    for inst,entries in pool.items():
        for i,z in enumerate(entries):z['layer']=i+1;z['root']=z.get('expectedMidi')
    put(root/'source-receipts.json',pool)
    return pianoBank,guitar,bank,pool
class Recorded:
    def __init__(self,root,notes,selected):
        self.root=root;self.pending=iter(notes);self.selected=selected;self.cache={}
    def zone(self,m,v):
        n=next(self.pending);require(n['midi']==m,'Note order');return self.selected[n['id']]
    def decode_piano(self,z,rate):
        key=(z['id'],rate)
        if key not in self.cache:
            p=local(self.root,z['path']);require(sha(p)==z['sha256'],'Original changed')
            q=subprocess.run(['sox','-V2','-R','-v','0.5',str(p),'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r',str(SR),'-','speed',str(rate),'rate',str(SR)],capture_output=True,check=True,timeout=90)
            a=np.frombuffer(q.stdout,'<f4').astype(np.float64)
            require('clip' not in q.stderr.decode().lower() and np.isfinite(a).all() and 0<np.max(abs(a))<.98,'Unsafe tuned recording')
            self.cache[key]=a
        return self.cache[key].copy()
def note_plan(p):
    perf={e['id']:e for e in p['performance']};require(len(perf)==len(p['notes']),'Performance mismatch')
    beat=60/p['bpm'];notes=[]
    for n in p['notes']:
        e=perf[n['id']];at=frames(n['beat']*beat+e['timing']);hold=frames(n['duration']*beat*e['articulation']);end=at+hold+frames(e['release'])
        require(at>=0 and end<frames(p['duration']),'Tail outside master')
        notes.append(dict(n,**{k:v for k,v in e.items() if k!='id'},stem=n['part'],atFrame=at,keyOffFrame=at+hold,endFrame=end))
    return sorted(notes,key=lambda n:(n['atFrame'],n['id']))
def synth(n,at):
    length=secs(n['endFrame']-n['atFrame']);hold=secs(n['keyOffFrame']-n['atFrame']);v=n['velocity']/127*n['gain'];part=n['part'];hz=440*2**((n['midi']-69)/12) if n['midi'] is not None else None
    l=dict(id=n['id'],at=at,duration=length,pan=n['pan'])
    if part=='pad':
        l.update(type='oscillator',frequency=hz,harmonics=[1,.26,.12,.045],jitter=.0009,gain=.033*v,envelope=[[0,0],[.24,.8],[hold*.65,1],[hold,.72],[length,0]],filter=[55,1900],delay=dict(seconds=.15,gain=.22))
    elif part=='sub':
        l.update(type='oscillator',frequency=hz,harmonics=[1,.12,.025],gain=.22*v,envelope=[[0,0],[.015,1],[hold,.52],[length,0]],filter=[25,800])
    elif part=='pluck':
        l.update(type='oscillator',frequency=hz,harmonics=[1,.4,.17,.09,.03],gain=.095*v,envelope=[[0,0],[.006,1],[.075,.38],[hold,.15],[length,0]],filter=[130,4500],delay=dict(seconds=.188,gain=.32))
    elif part=='kick':
        l.update(type='oscillator',frequency=103,endFrequency=43,harmonics=[1,.05],gain=.36*v,envelope=[[0,0],[.004,1],[.055,.52],[length,0]])
    else:l.update(type='noise',band=[1800,7800],gain=.08*v,envelope=[[0,0],[.004,1],[.035,.35],[length,0]])
    return l
def render(p,banks,out,window=5):
    pianoBank,guitar,bank,pool=banks;notes=note_plan(p);out.mkdir();(out/'operations').mkdir()
    selected={};assignment={};endByString={}
    for n in notes:
        part=n['part'];m=n['midi']
        if part=='guitar':
            # Honor preferred string if admitted and unoccupied; choose only exact note/technique alternatives.
            choices=sorted((s for midi,s,l in guitar.zones if midi==m and l==n['technique'] and guitar.zones[midi,s,l]['id'] not in REJECT),key=lambda s:(s!=n['string'],s))
            options=[s for s in choices if endByString.get(s,-1)<=n['atFrame']]
            require(bool(options),'No admitted playable guitar zone '+n['id']+' '+str(m));s=options[0];endByString[s]=n['endFrame'];assignment[n['id']]=dict(string=s,layer=n['technique'])
        elif part in ('recorder','harp','horn','horn-harmony','trumpet'):
            inst='horn' if part=='horn-harmony' else part
            z=min(pool[inst],key=lambda z:(abs(z['root']-m),abs(z['velocity']-n['velocity']/127),z['id']))
            require(abs(z['root']-m)<=5,'Source pitch coverage '+part+' '+str(m));selected[n['id']]=z
    ops=[];receipts=[]
    for i,(part,group) in enumerate(partitions(notes,window)):
        id,dest=operation_path(out,i);start=min(n['atFrame'] for n in group);end=max(n['endFrame'] for n in group)+frames(.205);require(end<=frames(p['duration']),'Operation beyond master')
        duration=secs(end-start);layers=[];entries={}
        if part in ('pad','sub','pluck','kick','texture'):
            for n in group:
                layers.append(synth(n,secs(n['atFrame']-start)));receipts.append(dict(id=n['id'],part=part,source='original-programmable-synthesis'))
        elif part=='drum':
            drums=sorted(pool['drum'],key=lambda z:('open' not in z['id'],z['id']))
            for n in group:
                z=drums[n.get('variant',0)%len(drums)];sid=z['id'];target=dest/'derived'/(sid+'.wav')
                if sid not in entries:
                    x,diag=safe_decode(bank/z['path']);x=x[z['offsetFrames']:][:SR*5];x=x*.42/max(abs(x));write_mono(target,x)
                    entries[sid]=dict(id=sid,path='derived/'+target.name,sha256=sha(target),creator=z['creator'],license=z['license'],sourceUrl=z['sourceUrl'],rightsEvidence='Pinned archived CC0 source and Git blob verified',title='Recorded frame drum',provenance=sid,tags=['frame-drum','research-only'],redistribution=True)
                length=secs(n['endFrame']-n['atFrame'])
                layers.append(dict(id=n['id'],type='sample',source=sid,at=secs(n['atFrame']-start),duration=length,gain=n['gain']*n['velocity']/127*.55,pan=n['pan'],envelope=[[0,0],[.003,1],[max(.01,length-.08),1],[length,0]]))
                receipts.append(dict(id=n['id'],part=part,source=sid,sha256=z['sha256']))
        else:
            beat=60/p['bpm'];req=dict(version=1,kind='piano',duration=duration,seed=0,tempo=p['bpm'],pedal=[],notes=[dict(midi=n['midi'],beat=secs(n['atFrame']-start)/beat,duration=secs(n['keyOffFrame']-n['atFrame'])/beat,velocity=n['velocity'],articulation=1,release=n['release']) for n in group])
            adapter=pianoBank if part=='piano' else AssignedZones(guitar,group,assignment) if part=='guitar' else Recorded(bank,group,selected)
            _,_,layers,entries,rr=piano(adapter,req,dest)
            for n,l,r in zip(group,layers,rr):
                l['id']=n['id'];l['pan']=n['pan'];l['gain']=rnd(l['gain']*n['gain'])
                if part in ('recorder','horn','horn-harmony','trumpet'):
                    length=l['duration'];cut=l['envelope'][2][0];attack=min(.045,cut*.3);l['envelope']=[[0,0],[attack,.84],[cut*.65,1],[cut,.91],[length,0]]
                    l['delay']=dict(seconds=.085 if part=='recorder' else .13,gain=.12)
                if part!='piano':
                    e=entries[l['source']];e['title']='Recorded '+part+' MIDI '+str(n['midi']);e['tags']=[part,'research-only'];e['rightsEvidence']='Pinned CC0 original SHA256/Git blob verified; calibrated finite playback'
                receipts.append(dict(id=n['id'],part=part,source=r['source'],rate=r['rate'],root=r['root'],layer=r['layer'],effectiveSeconds=l['duration']))
        manifest(dest,layers,entries,duration);ops.append(dict(id=id,stem=part,atFrame=start,gain=1.65 if p['id']!='after-the-signal' else 1))
    put(out/'plan.json',dict(frames=frames(p['duration']),operations=ops));put(out/'score.json',p);put(out/'realized-notes.json',receipts);put(out/'guitar-assignment.json',assignment)
    subprocess.run(['node',str(HERE.parent/'sound-forge-composable'/'mix.mjs'),str(out),'--allow-synthesis'],check=True)
def readpcm(p):
    with wave.open(str(p),'rb') as w:
        require((w.getnchannels(),w.getsampwidth(),w.getframerate())==(2,2,SR),'Bad PCM')
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32)
def check(p,out,repeat):
    a=readpcm(out/'master.wav');r=load(out/'mix-receipt.json');stems=[readpcm(out/('stem-'+s+'.wav')) for s in r['stems']]
    require(len(a)==2*frames(p['duration']) and np.array_equal(a,sum(stems)) and np.max(abs(a))<32768 and np.any(a),'Invalid master/stems')
    require(all(np.any(s) and np.max(abs(s))<32768 for s in stems),'Invalid stem')
    for name in ['master.wav']+['stem-'+s+'.wav' for s in r['stems']]:require(sha(out/name)==sha(repeat/name),'Non-deterministic '+name)
    rec=load(out/'realized-notes.json');require(len(rec)==len(p['notes']) and not REJECT.intersection(e['source'] for e in rec),'Note/source contract')
    return dict(id=p['id'],title=p['title'],genre=p['genre'],mood=p['mood'],seconds=p['duration'],notes=len(rec),stems=r['stems'],operations=len(r['operations']),peak=int(np.max(abs(a))),rmsDbfs=float(20*np.log10(np.sqrt(np.mean((a/32768.)**2)))),sha256=sha(out/'master.wav'),deterministic=True,exactStemSum=True,approval='research-only')
def main(archive,out):
    out.mkdir();root=out/'inputs';root.mkdir();banks=sources(root,archive);pieces=load(HERE/'pieces.json')
    require(len(pieces)==4 and all(25<=p['duration']<=35 for p in pieces) and sum(p['duration'] for p in pieces)<=140,'Showcase duration')
    review=out/'review';review.mkdir();reports=[]
    import tempfile
    with tempfile.TemporaryDirectory() as t:
        for p in pieces:
            target=out/p['id'];render(p,banks,target);repeat=pathlib.Path(t)/p['id'];render(p,banks,repeat)
            reports.append(check(p,target,repeat));shutil.copyfile(target/'master.wav',review/(p['id']+'.wav'))
    put(out/'qualification.json',reports);print(json.dumps(reports,indent=2));put(out/'inventory.json',{str(p.relative_to(out)):sha(p) for p in sorted(out.rglob('*')) if p.is_file() and not p.is_relative_to(root)})
if __name__=='__main__':main(pathlib.Path(sys.argv[1]).resolve(),pathlib.Path(sys.argv[2]).resolve())
