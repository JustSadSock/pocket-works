"""Recorded gesture extension and two-instrument finite-note ensemble. Existing graph/compiler/mixer."""
import copy,hashlib,math,pathlib,re,shutil,subprocess,sys,urllib.parse,wave
import numpy as np
from pitch_admission import diagnose
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'sound-forge-causal'))
from global_author import UniversalPack,SafePiano,build_acoustic,score_plan,partitions,operation_path,manifest,invoke,frames,secs,SR,load,put,sha,require,local,piano,rnd
from source_pack import safe_decode,semantic,write_mono
from author import gitblob,obj,arr,integer,num
def verify_bytes(p,s):
    require(p.is_file() and p.stat().st_size<=64*1024*1024,'Missing or oversized source')
    if 'size' in s:require(p.stat().st_size==s['size'],'Source size mismatch')
    if 'sha256' in s:require(sha(p)==s['sha256'],'Source SHA256 mismatch')
    if 'gitBlob' in s:require(gitblob(p)==s['gitBlob'],'Source Git blob mismatch')
    if 'sha1' in s:require(hashlib.sha1(p.read_bytes()).hexdigest()==s['sha1'],'Source SHA1 mismatch')
def acquire(lock,root):
    root.mkdir();g=lock['guitar'];base='https://raw.githubusercontent.com/'+g['repository']+'/'+g['revision']+'/'+g['directory']+'/'
    def get(url,p,s):
        p.parent.mkdir(parents=True,exist_ok=True)
        subprocess.run(['curl','--fail','--location','--retry','2','--max-time','90','--user-agent','PocketWorksSoundForge/0.1',url,'-o',str(p)],check=True)
        verify_bytes(p,s)
    for d in g['documents']:get(base+urllib.parse.quote(d['path']),root/'guitar'/d['path'],d)
    for z in g['zones']:get(base+urllib.parse.quote(z['file']),root/'guitar'/z['file'],z)
    for s in lock['gestures']:get(s['url'],root/'gestures'/s['file'],s)
class GesturePack:
    def __init__(self,base,lock,raw,dest):
        self.base=base;self.root=dest.resolve();self.root.mkdir();(self.root/'derived').mkdir()
        self.catalog=dict(base.catalog);self.sources=dict(base.sources);self.own=set();self.report=[]
        for s in lock['gestures']:
            p=local(raw/'gestures',s['file']);verify_bytes(p,s);x,diag=safe_decode(p)
            require(abs(len(x)/SR-s['seconds'])<.1,'Gesture duration mismatch')
            n=len(x);a=x*np.minimum(1,np.minimum(np.arange(n)/240,(n-1-np.arange(n))/1440));peak=float(np.max(abs(a)))
            require(peak>1e-6,'Silent gesture');gain=.55/peak
            id='gesture-'+s['id'];target=self.root/'derived'/(id+'.wav');write_mono(target,a*gain)
            sem=semantic(s['semantic']);receipt=dict(s,path=s['file'],sha256=sha(p),ingest=diag,normalizationGain=gain,frames=n,derivedSHA256=sha(target))
            e=dict(id=id,path='derived/'+target.name,sha256=sha(target),creator=s['creator'],license=s['license'],sourceUrl=s['sourceUrl'],rightsEvidence='Pinned Commons revision, documented author and permission, exact SHA1/size; safe deterministic whole gesture',title=s['id'],provenance=id,tags=[sem['material'],sem['interaction'],sem['object'],sem['character'],sem['role']],redistribution=True,semantic=sem)
            require(id not in self.catalog,'Duplicate sample');self.catalog[id]=e;self.sources[id]=receipt;self.own.add(id);self.report.append(receipt)
        put(self.root/'gesture-receipts.json',self.report)
    def contacts(self,material,interaction,selection=None):
        obj(selection,['object','character','role','minConfidence'])
        confidence=num(selection['minConfidence'],0,1,'minimum confidence')
        return sorted([e for e in self.catalog.values() if e['semantic']['material']==material and e['semantic']['interaction']==interaction and all(e['semantic'][k]==selection[k] for k in ('object','character','role')) and e['semantic']['confidence']>=confidence],key=lambda e:e['id'])
    def sample_file(self,e):
        if e['id'] not in self.own:return self.base.sample_file(e)
        p=local(self.root,e['path']);require(sha(p)==e['sha256'],'Gesture derivative mismatch');return p
class GuitarBank:
    """Recorded exact pitch, explicit string and technique; adapt to existing finite-note compiler."""
    def __init__(self,lock,raw,report=None):
        self.root=(raw/'guitar').resolve();self.spec=lock['guitar'];self.zones={};self.original={};self.decodes={};self.audit=[]
        for d in self.spec['documents']:verify_bytes(local(self.root,d['path']),d)
        require('CC0 1.0 Universal' in (self.root/'LICENSE').read_text(),'Unexpected guitar license')
        for z in self.spec['zones']:
            result=dict(z,provenancePassed=False,decodePassed=False,pitchPassed=False,decayMeasured=False,performerEligible=False)
            try:
                p=local(self.root,z['file']);verify_bytes(p,z);result['provenancePassed']=True
                x,diag=safe_decode(p);result.update(decodePassed=True,ingest=diag)
                env=np.sqrt(np.mean(x[:len(x)//480*480].reshape(-1,480)**2,axis=1))
                active=np.flatnonzero(env>max(env)*.035);require(len(active)>0,'Silent string')
                offset=max(0,int(active[0]*480-240));a=x[offset:]
                pitch=diagnose(a,z['midi']);result['pitch']=pitch;result['pitchPassed']=pitch['pitchPassed']
                rms=lambda v:float(np.sqrt(np.mean(v*v)))
                first=a[:round(.18*SR)];tail=a[round(.85*SR):round(1.1*SR)]
                require(len(tail)>0 and rms(first)>1e-8,'Insufficient finite decay')
                decay=20*math.log10(max(rms(tail),1e-12)/rms(first))
                last=a[max(0,len(a)-round(.15*SR)):]
                result.update(decayMeasured=True,decayDb=decay,terminalDecayDb=20*math.log10(max(rms(last),1e-12)/rms(first)),availableSeconds=len(a)/SR,offsetFrames=offset)
                # Decay measurements characterize the recorded envelope; they do not prove musical quality.
                result['performerEligible']=bool(pitch['pitchPassed'] and decay<0)
                if result['performerEligible']:
                    stringIndex=['StringLowE','StringA','StringD','StringG','StringB','StringHighE'].index(z['string'])
                    q=dict(z,root=z['midi'],layer=stringIndex*3+z['layer'],techniqueLayer=z['layer'],measuredMidi=pitch['measuredMidi'],offsetFrames=offset,path=z['file'],creator=self.spec['creator'],license=self.spec['license'],sourceUrl='https://github.com/'+self.spec['repository']+'/blob/'+self.spec['revision']+'/'+self.spec['directory']+'/'+z['file'],pitchCorrelation=pitch['correlation'],decayDb=decay,ingest=diag)
                    self.zones[(z['midi'],z['string'],z['layer'])]=q;self.original[z['id']]=q
                else:result['reason']=pitch['reason'] if not pitch['pitchPassed'] else 'no measured decay in 0.85–1.1s window'
            except (ValueError, OSError, subprocess.SubprocessError) as exc:result['reason']=str(exc)
            self.audit.append(result)
            print('GUITAR_ADMISSION '+__import__('json').dumps({k:result.get(k) for k in ('id','provenancePassed','decodePassed','pitchPassed','decayDb','performerEligible','reason')}|{'pitch':{k:v for k,v in result.get('pitch',{}).items() if k!='windows'}},allow_nan=False),flush=True)
        if report is not None:put(report,self.audit)
        target=next((z for z in self.audit if z['id']=='g-6-71-1'),None)
        if target:print('B4_DIAGNOSTIC '+__import__('json').dumps(target,allow_nan=False),flush=True)
        require(all(z['provenancePassed'] and z['decodePassed'] for z in self.audit),'Original source provenance/decode failure')
    def decode_piano(self,z,rate):
        # Exact recorded MIDI root; only bounded tuning correction, not note transposition.
        require(abs(rate-1)<.05,'Excess correction')
        # Compiler asks for tuning correction; use same safe decoder at requested rate, documented.
        key=(z['id'],rate)
        if key not in self.decodes:
            p=local(self.root,z['path']);verify_bytes(p,z)
            r=subprocess.run(['sox','-V2','-R','-v','0.5',str(p),'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r',str(SR),'-','speed',str(rate),'rate',str(SR)],capture_output=True,check=True,timeout=90)
            a=np.frombuffer(r.stdout,'<f4').astype(np.float64)
            require(not re.search('clip',r.stderr.decode('utf8','replace'),re.I) and np.isfinite(a).all() and 0<float(np.max(abs(a)))<.98,'Unsafe string conversion')
            self.decodes[key]=a
        return self.decodes[key].copy()
class AssignedZones:
    def __init__(self,bank,notes,assign):
        self.root=bank.root;self.bank=bank;self.pending=iter(notes);self.assign=assign
    def zone(self,midi,velocity):
        n=next(self.pending);require(n['midi']==midi,'Note ordering mismatch')
        a=self.assign[n['id']];return self.bank.zones[(midi,a['string'],a['layer'])]
    def decode_piano(self,z,rate):return self.bank.decode_piano(z,rate)
def resolve_assignment(bank,plan,assignment):
    """Keep existing assignments; only rejected source zones may change string.
    Same MIDI and recorded technique required. Check complete release intervals.
    """
    notes=[n for n in plan['notes'] if n['voice']=='guitar'];chosen=copy.deepcopy(assignment);changes=[]
    for n in notes:
        a=assignment[n['id']]
        if (n['midi'],a['string'],a['layer']) in bank.zones:continue
        alternatives=sorted((s for m,s,l in bank.zones if m==n['midi'] and l==a['layer']),key=lambda s:(abs(['StringLowE','StringA','StringD','StringG','StringB','StringHighE'].index(s)-['StringLowE','StringA','StringD','StringG','StringB','StringHighE'].index(a['string'])),s))
        compatible=[]
        for s in alternatives:
            if any(q['id']!=n['id'] and chosen[q['id']]['string']==s and n['atFrame']<q['endFrame'] and q['atFrame']<n['endFrame'] for q in notes):continue
            compatible.append(s)
        require(bool(compatible),'No admitted same-pitch same-technique playable alternative for '+n['id'])
        chosen[n['id']]=dict(a,string=compatible[0]);changes.append(dict(note=n['id'],midi=n['midi'],previous=a,replacement=chosen[n['id']],reason='original zone failed admission'))
    return chosen,changes

def ensemble(base,bank,score,performance,assignment,out,window=4):
    plan=score_plan(score,performance);out=pathlib.Path(out).resolve();require(not out.exists(),'Output exists')
    require(set(assignment)=={n['id'] for n in plan['notes'] if n['voice']=='guitar'},'Missing or extra guitar assignment')
    require(all(n['voice'] in ('piano','guitar') for n in plan['notes']),'Unknown instrument')
    # Piano pedal only: recalculate guitar key-off and natural release from global performance.
    for n in plan['notes']:
        if n['voice']=='guitar':
            n['pedalOffFrame']=n['keyOffFrame'];n['endFrame']=n['keyOffFrame']+frames(n['release'])
    original_assignment=assignment;assignment,changes=resolve_assignment(bank,plan,assignment)
    strings={}
    for n in plan['notes']:
        if n['voice']!='guitar':continue
        a=assignment[n['id']];obj(a,['string','layer']);integer(a['layer'],1,3,'technique')
        require((n['midi'],a['string'],a['layer']) in bank.zones,'Missing exact guitar recording')
        last=strings.get(a['string'],-1);require(n['atFrame']>=last,'Overlapping notes on one guitar string');strings[a['string']]=n['endFrame']
    out.mkdir();(out/'operations').mkdir();ops=[];real=[]
    try:
        for i,(stem,group) in enumerate(partitions(plan['notes'],window)):
            id,dest=operation_path(out,i);start=min(n['atFrame'] for n in group);end=max(n['endFrame'] for n in group)+2
            require(end<=plan['frames'] and end-start<=12*SR,'Invalid partition tail')
            beat=60/plan['tempo'];req=dict(version=1,kind='piano',duration=secs(end-start),seed=0,tempo=plan['tempo'],pedal=[],notes=[dict(midi=n['midi'],beat=secs(n['atFrame']-start)/beat,duration=secs(n['pedalOffFrame']-n['atFrame'])/beat,velocity=n['velocity'],articulation=1,release=n['release']) for n in group])
            adapter=AssignedZones(bank,group,assignment) if stem=='guitar' else base
            _,_,layers,entries,receipts=piano(adapter,req,dest)
            for n,l,r in zip(group,layers,receipts):
                l['id']='note-'+n['id'];l['pan']=rnd(max(-1,min(1,l['pan']*.42+(-.24 if stem=='piano' else .28))))
                if stem=='guitar':l['gain']=rnd(l['gain']*.90)
                real.append(dict(id=n['id'],instrument=stem,source=r['source'],root=r['root'],layer=r['layer'],atFrame=n['atFrame'],effectiveFrames=frames(l['duration']),scheduledEndFrame=n['endFrame'],pan=l['pan'],assignment=assignment.get(n['id'])))
            manifest(dest,layers,entries,req['duration']);ops.append(dict(id=id,stem=stem,atFrame=start,gain=1))
        put(out/'global-score.json',plan);put(out/'realized-notes.json',sorted(real,key=lambda n:n['id']));put(out/'guitar-zones.json',list(bank.original.values()));put(out/'score.json',score);put(out/'performance.json',performance);put(out/'assignment.json',assignment);put(out/'requested-assignment.json',original_assignment);put(out/'assignment-changes.json',changes);invoke(out,plan['frames'],ops)
    except Exception:shutil.rmtree(out);raise
def render_all(lock,raw,base_lock,base_digest,archives,out):
    out.mkdir();base=UniversalPack(base_lock,base_digest,archives,out/'base-pack')
    gestures=GesturePack(base,lock,raw,out/'gestures');build_acoustic(gestures,load(HERE/'door.json'),out/'door')
    guitar=GuitarBank(lock,raw,out/'guitar-admission.json');ensemble(SafePiano(base.archives['practical']),guitar,load(HERE/'score.json'),load(HERE/'performance.json'),load(HERE/'assignment.json'),out/'ensemble')
    return base,gestures,guitar
if __name__=='__main__':
    if len(sys.argv)==4 and sys.argv[1]=='acquire':acquire(load(pathlib.Path(sys.argv[2])),pathlib.Path(sys.argv[3]))
    elif len(sys.argv)==8 and sys.argv[1]=='render':
        lock=pathlib.Path(sys.argv[2]);locksha=sys.argv[3];raw,baselock,archives,out=map(pathlib.Path,sys.argv[4:])
        require(sha(lock)==locksha,'External source lock mismatch')
        render_all(load(lock),raw.resolve(),baselock,sha(baselock),archives.resolve(),out.resolve())
    else:raise SystemExit('acquire LOCK NEW_RAW or render LOCK LOCK_SHA RAW BASE_LOCK ARCHIVES NEW_OUTPUT')
