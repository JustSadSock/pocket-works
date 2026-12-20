"""Bounded Sound Craft research. New assets only; no production catalog admission.
Usage: sound_craft.py study PRIOR OUT | render PACKAGE RECIPE OUTPUT
The organic package contains measured envelopes, not a replay buffer.
"""
import hashlib,json,math,pathlib,shutil,subprocess,sys,tempfile,time,resource,os
import numpy as np
from scipy.signal import find_peaks
from acoustic_resynthesis import SR,sha,decode,analyze,render,save,select_event,descriptors,distance
from acoustic_authoring import engines,load_package,local_file,curve,bounded,synthesize
from acoustic_craft import extract,candidate,metrics,N,H,B

ROOT=pathlib.Path(__file__).resolve().parent
FILES=('sound_craft.py','acoustic_resynthesis.py','acoustic_authoring.py','acoustic_craft.py')
def dump(p,v):
    p.write_text(json.dumps(v,indent=2,allow_nan=False)+'\n')
def pin():
    return {name:sha(ROOT/name) for name in FILES}
def read(p):
    return json.loads(p.read_text())
def fade(x,head=96,tail=480):
    i=np.arange(len(x))
    return x*np.minimum(1,np.minimum(i/head,(len(x)-1-i)/tail))
def pad(x,n):
    return np.pad(x,(0,n-len(x)))
def rms(x):
    return float(np.sqrt(np.mean(x*x)))
def verify_archive(p):
    ledger=read(p/'archive-sha256.json')
    if len(ledger)!=447:raise ValueError('Unexpected baseline ledger')
    for name,h in ledger.items():
        if sha(local_file(p,name))!=h:raise ValueError('Baseline checksum mismatch: '+name)
    return ledger
def strongest_event(x,seconds=.35):
    # Automatic energetic event, not a verified isolated physical gesture.
    hop=480
    e=np.array([rms(x[k:k+hop]) for k in range(0,len(x),hop)])
    peaks,_=find_peaks(e,distance=8,prominence=max(1e-7,e.max()*.08))
    if not len(peaks):raise ValueError('No separated energetic event')
    peak=int(peaks[np.argmax(e[peaks])])
    a=max(0,(peak-3)*hop)
    b=min(len(x),a+round(seconds*SR))
    following=[int(k)*hop for k in peaks if k>peak+5]
    if following:b=min(b,following[0]-hop)
    if b-a<2048:raise ValueError('Event too short')
    return fade(x[a:b]),(a,b),peak*hop-a
def write_stems(out,name,stems,gain):
    # Integer sum is the master. No independent normalization or saturation.
    q={k:np.rint(v*gain*32767).astype(np.int64) for k,v in stems.items()}
    total=sum(q.values())
    if max(max(abs(v)) for v in [*q.values(),total])>=32767:
        raise ValueError('PCM clipping')
    hashes={k:save(out/(name+'-'+k+'.wav'),v/32767) for k,v in q.items()}
    hashes['master']=save(out/(name+'-master.wav'),total/32767)
    import wave
    def pcm(path):
        with wave.open(str(path),'rb') as w:
            return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int64)
    if not np.array_equal(pcm(out/(name+'-master.wav')),sum(pcm(out/(name+'-'+k+'.wav')) for k in q)):
        raise ValueError('Non-exact stem master')
    return hashes
def metal(out,x,peak,rights):
    out.mkdir()
    m=analyze(x)
    # Fixed attack prefix; overlap only after the detected contact.
    cut=min(len(x)-480,peak+1200)
    cross=min(720,len(x)-cut)
    if cut<1 or cross<1:raise ValueError('Contact window too short')
    variants={
      'reference-tail':dict(duration=1.,modalMix=1.,noiseMix=1.),
      'long-resonance':dict(duration=1.65,modalMix=1.,noiseMix=1.),
      'roughness-only':dict(duration=1.,modalMix=1.,noiseMix=1.6),
      'uneven-decay-only':dict(duration=1.,modalMix=1.,noiseMix=1.,tonalEnvelope=[[0,1],[.35,1],[.5,.25],[.72,.55],[1,0]]),
      'rough-damped':dict(duration=.8,modalMix=.55,noiseMix=1.6,noiseEnvelope=[[0,1],[.45,.8],[1,.05]])}
    rendered={k:synthesize(dict(model=m,seed=914,controls={}),v) for k,v in variants.items()}
    n=max(len(x),*(len(a) for a,b in rendered.values()))
    mask=np.clip((np.arange(n)-cut)/cross,0,1)
    attack=pad(x,n)*(1-mask)
    stems={k:dict(attack=attack,body=pad(a,n)*mask,texture=pad(b,n)*mask) for k,(a,b) in rendered.items()}
    # Add secondary modeled microcontacts to the unchanged reference hybrid only.
    # Deliberate delayed timing and different amplitudes; not recovered physical strikes.
    micro=np.zeros(n);a,b=rendered['reference-tail'];tick=fade((a+b)[:min(len(a),1920)])
    offsets=[cut+cross+720,cut+cross+2640]
    for at,level in zip(offsets,(.18,.09)):
        length=min(len(tick),n-at)
        if length>0:micro[at:at+length]+=tick[:length]*level
    if np.any(micro):stems['secondary-contacts']={**stems['reference-tail'],'microimpact':micro}
    direct=pad(x,n)
    gain=min(1,.75/max(max(abs(v)) for v in [direct,*[sum(s.values()) for s in stems.values()],*[v for s in stems.values() for v in s.values()]]))
    files={'direct':save(out/'direct.wav',direct*gain)}
    for k,s in stems.items():
        assert np.array_equal(sum(s.values())[:cut],direct[:cut])
        assert all(np.all(v[:cut]==0) for v in (s['body'],s['texture']))
        files[k]=write_stems(out,k,s,gain)
    assert not np.array_equal(sum(stems['long-resonance'].values())[cut:],sum(stems['rough-damped'].values())[cut:])
    dump(out/'model.json',m)
    report=dict(rights=rights,controls=variants,attackFrames=cut,crossfadeFrames=cross,comparisonGain=gain,files=files,
                metrics={k:metrics(sum(s.values())) for k,s in stems.items()},directMetrics=metrics(direct),
                tailRms={k:rms(sum(s.values())[cut:]) for k,s in stems.items()},
                tailEnergyByStem={k:{j:float(np.sum(v[cut:]**2)) for j,v in s.items()} for k,s in stems.items()},
                microimpact=dict(offsetsFrames=offsets,gains=[.18,.09],rendered='secondary-contacts' in stems),
                scope='Recorded attack plus editable tonal and stochastic body; acoustic transforms, not force or measured physical geometry. Roughness is a noise-mix proxy; secondary contacts are authored delayed resynthesized ticks, not separately identified real impacts.')
    dump(out/'report.json',report)
    return report

def organic_package(out,x,original,rights):
    out.mkdir()
    if rights['license'] not in ('CC0-1.0','public-domain'):raise ValueError('Organic source not admitted')
    shutil.copyfile(original,out/original.name)
    notice=out/'RIGHTS.json'
    dump(notice,rights)
    m=analyze(x)
    a,b=render(m,77)
    fine=extract(x,a)
    deps=[dict(path=f.name,sha256=sha(f),license=rights['license'],creator=rights['creator'],sourceUrl=rights['sourceUrl'],
               provenance=rights['provenance'],rightsEvidence=rights['rightsEvidence'],redistribution=True) for f in (out/original.name,notice)]
    dump(out/'package.json',dict(version=1,engine=engines(),approval='research-only',scope='Organic breathing gesture, direction unknown',
         limitations='No classification as inhale/exhale; not speech or physical respiratory simulation',seed=77,controls={},model=m,dependencies=deps))
    dump(out/'fine.json',dict(fft=N,hop=H,bands=B.tolist(),power=fine.tolist()))
    dump(out/'authoring.json',dict(version=1,engine=pin(),packageSha256=sha(out/'package.json'),fineSha256=sha(out/'fine.json')))
def organic(out,c):
    out=out.resolve()
    manifest=read(out/'authoring.json')
    if manifest.get('version')!=1 or manifest.get('engine')!=pin():raise ValueError('Unpinned authoring backend')
    for name,key in [('package.json','packageSha256'),('fine.json','fineSha256')]:
        if sha(local_file(out,name))!=manifest.get(key):raise ValueError('Model checksum mismatch')
    p=load_package(out/'package.json')
    f=read(out/'fine.json')
    fine=np.asarray(f['power'],float)
    if (f['fft'],f['hop'],f['bands'])!=(N,H,B.tolist()) or fine.shape!=(math.ceil(p['model']['frames']/H)+1,len(B)-1) or not np.isfinite(fine).all() or np.min(fine)<0:
        raise ValueError('Invalid short-band model')
    if set(c)!={'seed','duration','flow','highBands','gain','noiseMix','modalMix','outputGain'}:raise ValueError('Unknown/missing controls')
    seed=c['seed']
    if type(seed) is not int:raise ValueError('Seed must be integer')
    bounded(seed,0,2**32-1)
    duration=bounded(c['duration'],.5,2)
    gain=bounded(c['gain'],0,4)
    bounded(c['outputGain'],0,128)
    a,b=synthesize(p,dict(duration=duration,noiseMix=bounded(c['noiseMix'],0,2),modalMix=bounded(c['modalMix'],0,2)),seed)
    n=math.ceil(len(a)/H)+1
    u=np.linspace(0,1,n)
    power=np.stack([np.interp(u,np.linspace(0,1,len(fine)),v) for v in fine.T],axis=1)
    if len(c['highBands'])!=power.shape[1]:raise ValueError('One curve per short band required')
    for i,v in enumerate(c['highBands']):power[:,i]*=curve(v,u,0,2)**2
    x=fade(candidate(a,b,power,seed)*curve(c['flow'],np.linspace(0,1,len(a)))*gain)
    if not np.isfinite(x).all():raise ValueError('Nonfinite gesture')
    return x
def render_cli(package,recipe,output):
    c=read(recipe)
    x=organic(package,c)*c['outputGain']
    save(output,x)
def variants():
    def v(seed,duration,flow,h,gain,noise,modal):
        return dict(seed=seed,duration=duration,flow=flow,highBands=[[[0,1],[.45,h],[1,.35]] for _ in range(len(B)-1)],
                    gain=gain,noiseMix=noise,modalMix=modal,outputGain=1.)
    return dict(steady=v(77,1,[[0,0],[.2,.8],[.65,1],[1,0]],1,1,1,1),
        restrained=v(78,1.3,[[0,0],[.35,.6],[.7,.7],[1,0]],.6,.8,.85,.8),
        irregular=v(79,.9,[[0,0],[.15,1],[.42,.35],[.67,.9],[1,0]],1.35,1,1.15,.7))
def restore(package,recipe,expected):
    start=time.perf_counter()
    with tempfile.TemporaryDirectory(prefix='sound-craft-') as tmp:
        tmp=pathlib.Path(tmp)
        shutil.copytree(package,tmp/'package')
        engine=tmp/'engine';engine.mkdir()
        for f in FILES:shutil.copyfile(ROOT/f,engine/f)
        # acoustic_craft imports only the other pinned modules.
        shutil.copyfile(recipe,tmp/'recipe.json')
        cmd=[sys.executable,'-I','-c','import sys,runpy;sys.path.insert(0,sys.argv.pop(1));sys.argv[0]=sys.argv.pop(1);runpy.run_path(sys.argv[0],run_name="__main__")',
             str(engine),str(engine/'sound_craft.py'),'render',str(tmp/'package'),str(tmp/'recipe.json'),str(tmp/'out.wav')]
        env={'PATH':os.environ['PATH'],'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1','PYTHONNOUSERSITE':'1'}
        def run():return subprocess.run(cmd,cwd=tmp,env=env,capture_output=True,timeout=45)
        result=run()
        if result.returncode:raise RuntimeError(result.stderr.decode())
        assert sha(tmp/'out.wav')==sha(expected)
        bad=read(tmp/'recipe.json');bad['duration']=-1;dump(tmp/'recipe.json',bad)
        assert run().returncode!=0
        shutil.copyfile(recipe,tmp/'recipe.json')
        f=tmp/'package/fine.json';f.write_bytes(f.read_bytes()+b' ')
        assert run().returncode!=0
        shutil.copyfile(package/'fine.json',f)
        d=read(tmp/'package/package.json')['dependencies'][0]
        (tmp/'package'/d['path']).write_bytes(b'tampered')
        assert run().returncode!=0
    return dict(exactWav=True,invalidControlRejected=True,modelTamperRejected=True,sourceTamperRejected=True,
                wallSeconds=time.perf_counter()-start,scope='Fresh isolated process with copied files; same pinned interpreter and dependencies.')
def study(prior,out):
    start=time.perf_counter();prior=prior.resolve();out.mkdir(parents=True)
    ledger=verify_archive(prior);dump(out/'previous-native-receipt.json',ledger)
    refs=prior/'perceptual/references'
    receipts=read(refs/'acquisition.json')
    smith=next(e for e in receipts if e['license']=='CC-BY-4.0')
    uj=next(e for e in receipts if e['file']=='Ujjayi.ogg')
    for e in (smith,uj):
        f=refs/e['file']
        assert e['status']=='acquired' and sha(f)==e['sha256'] and hashlib.sha1(f.read_bytes()).hexdigest()==e['sha1']
    s,window,peak=strongest_event(decode(refs/smith['file']))
    rights=dict(smith,sourceWindowFrames=window,changes='Mono 48kHz decode, automatic event excerpt and fades; hybrid adds modeled tonal and stochastic components, timing, damping and noise edits.',
                derivativeLicense='CC-BY-4.0',scope='Attributed research derivative only; hand-forging hot steel on anvil, not sword; no CC0 admission.')
    metal_report=metal(out/'smithy',s,peak,rights)
    shutil.copyfile(refs/smith['file'],out/'smithy'/smith['file'])
    dump(out/'smithy/ATTRIBUTION.json',rights)
    src=next(e for e in read(prior/'report.json')['sources'] if e['group']=='metal' and e['split']=='train')
    foley,offset=select_event(decode(prior/'originals'/src['file']))
    dump(out/'metal-comparison.json',dict(smithy=descriptors(s),foley=descriptors(foley),
        distance=distance(descriptors(s),descriptors(foley)),foleySource=src,foleyOffsetFrames=offset,
        scope='Different physical analogue and recording conditions; no calibrated material equivalence.'))
    breath=next(e for e in read(prior/'documentary/documentary-receipts.json') if e['kind']=='breathing')
    assert breath['status']=='acquired'
    base=prior/'documentary'/breath['file'];a,b=breath['windows'][0]
    ux=decode(refs/uj['file'])
    # Use the archived documented excerpt if present; no direction classification.
    a2,b2=uj.get('excerptFrames',[0,min(len(ux),SR)])
    inputs=[('breathing-man',decode(base)[a:b],base,dict(breath,provenance='First archived energetic window; direction unknown',sourceWindowFrames=[a,b])),
            ('ujjayi',ux[a2:b2],refs/uj['file'],dict(uj,provenance='Archived energetic excerpt; Ujjayi, direction unknown',rightsEvidence='Pinned Commons CC0 declaration and native receipt',sourceWindowFrames=[a2,b2]))]
    organic_reports={}
    for name,x,original,rights in inputs:
        t=time.perf_counter();folder=out/name;folder.mkdir()
        package=folder/'model';organic_package(package,x,original,rights)
        recipes=variants()
        waves={k:organic(package,c) for k,c in recipes.items()}
        gain=float(min(128,.7/max(max(abs(v)) for v in [x,*waves.values()])))
        files={'direct':save(folder/'direct.wav',x*gain)}
        for k,c in recipes.items():
            c['outputGain']=gain;dump(folder/(k+'.json'),c)
            assert np.array_equal(waves[k],organic(package,c))
            files[k]=save(folder/(k+'.wav'),waves[k]*gain)
        assert not np.array_equal(waves['steady'],waves['irregular'])
        restored=restore(package,folder/'steady.json',folder/'steady.wav')
        organic_reports[name]=dict(files=files,comparisonGain=gain,direction='unknown',restore=restored,
            metrics={k:metrics(v) for k,v in waves.items()},controls=recipes,wallSeconds=time.perf_counter()-t)
    engine=out/'engine';engine.mkdir()
    for f in FILES:shutil.copyfile(ROOT/f,engine/f)
    dump(out/'report.json',dict(baselineVerified=len(ledger),metal=metal_report,organic=organic_reports,
        wallSeconds=time.perf_counter()-start,parentMaxRssKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
        childMaxRssKiB=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss,
        approval='research-only; no listening or game qualification claimed'))
if __name__=='__main__':
    if sys.argv[1]=='study':study(*map(pathlib.Path,sys.argv[2:]))
    elif sys.argv[1]=='render':render_cli(*map(pathlib.Path,sys.argv[2:]))
    else:raise ValueError('Unknown command')
