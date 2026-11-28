"""Three bounded production tasks, derived from immutable native evidence.
No engine rewrite; short-band model used only for the breathing experiment.
"""
import json,pathlib,sys,shutil,time,resource,hashlib,urllib.parse
import numpy as np
from scipy.signal import find_peaks
from acoustic_resynthesis import decode,select_event,analyze,render,save,sha,SR
from acoustic_authoring import engines,synthesize,curve
from acoustic_craft import extract,candidate,err,metrics
from acoustic_documentary import get
def dump(p,x):p.write_text(json.dumps(x,indent=2)+'\n')
def rms(x):return float(np.sqrt(np.mean(x*x)))
def db(x):return float(20*np.log10(max(rms(x),1e-12)))
def normalized(x,n):
    return np.interp(np.linspace(0,1,n),np.linspace(0,1,len(x)),x)
def fade(x):
    n=len(x);return x*np.minimum(1,np.minimum(np.arange(n)/96,(n-1-np.arange(n))/480))
def acquire(out):
    specs=[
      dict(file='WWS Smithysteelforging2.ogg',sha1='3cf8410514ed2db800c181a81e8af9ef74ccd8fa',size=968290,revision=1234708420,license='CC-BY-4.0',creator='Work With Sounds / Museum of Municipal Engineering; recordist Monika Widzicka',description='Hand forging hot steel for a horseshoe on an anvil, not a sword or shield',upload='2015-12-08'),
      dict(file='Ujjayi.ogg',sha1='ed0127fa4773ac9e56fd9b9b2cc3444c547a9f9b',size=133717,revision=1217969455,license='CC0-1.0',creator='Lcporschen',description='Ujjayi breathing, not confirmed isolated exhale',upload='2026-04-08')]
    receipts=[]
    for s in specs:
        e={**s,'sourceUrl':'https://commons.wikimedia.org/w/index.php?oldid='+str(s['revision']),'licenseUrl':'https://creativecommons.org/licenses/by/4.0/' if s['license']=='CC-BY-4.0' else 'https://creativecommons.org/publicdomain/zero/1.0/'}
        try:
            q=urllib.parse.urlencode({'action':'query','titles':'File:'+s['file'],'prop':'imageinfo','iiprop':'url|sha1|size|timestamp','format':'json'})
            j=json.loads(get('https://commons.wikimedia.org/w/api.php?'+q,100000))
            i=next(iter(j['query']['pages'].values()))['imageinfo'][0]
            assert urllib.parse.urlsplit(i['url']).hostname=='upload.wikimedia.org'
            assert i['timestamp'].startswith(s['upload']) and i['size']==s['size']
            b=get(i['url'],2*1024*1024);assert len(b)==s['size'] and hashlib.sha1(b).hexdigest()==s['sha1'] and b[:4]==b'OggS'
            p=out/s['file'];p.write_bytes(b);e.update(status='acquired',sha256=sha(p))
        except Exception as ex:e.update(status='blocked',reason=str(ex))
        receipts.append(e)
    dump(out/'acquisition.json',receipts)
    return receipts
def package(out,name,model,source,license,creator,url,rights,provenance,seed=914):
    p=out/'packages'/name;p.mkdir(parents=True)
    original=p/source.name;shutil.copyfile(source,original)
    notice=p/'RIGHTS.txt';notice.write_text(f'{creator}\n{license}\n{url}\n{rights}\n{provenance}\n')
    deps=[dict(path=f.name,sha256=sha(f),license=license,creator=creator,sourceUrl=url,rightsEvidence=rights,provenance=provenance,redistribution=True) for f in (original,notice)]
    data=dict(version=1,engine=engines(),approval='research-only',scope=name+'; acoustic analogue',limitations='No physical force calibration or inferred breath direction',seed=seed,controls={},model=model,dependencies=deps)
    f=p/'package.json';dump(f,data)
    return dict(id=name,path=str(f.relative_to(out)),sha256=sha(f))
def sample(out,name,x,license,creator,url,rights,provenance):
    f=out/'samples'/(name+'.wav');save(f,x)
    return dict(id=name,path=str(f.relative_to(out)),sha256=sha(f),license=license,creator=creator,sourceUrl=url,rightsEvidence=rights,provenance=provenance,redistribution=True,title=name,tags=['research','acoustic'])
def main(prior,out):
    start=time.perf_counter();prior=pathlib.Path(prior);out=pathlib.Path(out);out.mkdir(parents=True);(out/'samples').mkdir();(out/'references').mkdir()
    ledger=json.loads((prior/'archive-sha256.json').read_text());assert len(ledger)==331
    for f,h in ledger.items():assert sha(prior/f)==h,f
    dump(out/'previous-native-receipt.json',ledger)
    sources=json.loads((prior/'report.json').read_text())['sources']
    src=next(s for s in sources if s['group']=='metal' and s['split']=='train')
    held=next(s for s in sources if s['group']=='metal' and s['split']=='holdout')
    original=prior/'originals'/src['file'];x,_=select_event(decode(original));y,_=select_event(decode(prior/'originals'/held['file']))
    t=time.perf_counter();m=analyze(x);a,b=render(m,914);metalSeconds=time.perf_counter()-t
    new=candidate(a,b,extract(x,a),914)
    # Unchanged previously rejected procedural control, same category, not the same physical object.
    old=decode(prior/'controls/metal-old.wav')
    metalControls={'recorded':x,'holdout':y,'procedural':old,'baseline':a+b,'short-band':new}
    # One event-wide gain from the recorded control's peak; applied to all methods, never to layers independently.
    g=min(.7/max(max(abs(v)) for v in metalControls.values()),.7/max(abs(x)))
    items=[];models=[package(out,'metal',m,original,src['license'],src['creator'],src['sourceUrl'],'Kenney Impact Sounds CC0; archived original license',src['conditions'])]
    shutil.copyfile(prior/'impact-sounds-LICENSE.txt',out/'references/impact-sounds-LICENSE.txt')
    shutil.copyfile(prior/'rpg-audio-LICENSE.txt',out/'references/rpg-audio-LICENSE.txt')
    for name,v in metalControls.items():
        if name=='recorded':items.append(sample(out,'metal-recorded',v,src['license'],src['creator'],src['sourceUrl'],'Kenney Impact Sounds CC0',src['conditions']+'; extracted event, deterministic mono decode'))
        else:save(out/'references'/('metal-'+name+'.wav'),v*g)
    save(out/'references/metal-recorded.wav',x*g)
    # Independently acquired documentary analogue, not admitted to the CC0 catalog.
    receipts=acquire(out/'references')
    for e in receipts:
        if e['status']!='acquired':continue
        signal=decode(out/'references'/e['file']);step=480
        energy=np.array([rms(signal[k:k+step]) for k in range(0,len(signal),step)])
        peaks,_=find_peaks(energy,distance=80,prominence=max(.0001,energy.max()*.12))
        if len(peaks):
            k=int(peaks[np.argmax(energy[peaks])]);left=max(0,k-10)*step;right=min(len(signal),(k+80)*step)
            v=fade(signal[left:right]);save(out/'references'/('smithy-control.wav' if e['license']=='CC-BY-4.0' else 'ujjayi-control.wav'),v*min(1,.7/max(abs(v))))
            e['excerptFrames']=[left,right];e['changes']='Mono resample, automatic energetic excerpt, boundary fade and gain. No classification of breath direction.'
    dump(out/'references/acquisition.json',receipts)
    recs=json.loads((prior/'documentary/documentary-receipts.json').read_text());breath=next(e for e in recs if e['kind']=='breathing')
    assert breath['status']=='acquired'
    orig=prior/'documentary'/breath['file'];signal=decode(orig);w0,w1=breath['windows'][:2];x=signal[w0[0]:w0[1]];heldbreath=signal[w1[0]:w1[1]]
    t=time.perf_counter();model=analyze(x);a,b=render(model,77);fine=extract(x,a);breathPrep=time.perf_counter()-t
    models.append(package(out,'breathing',model,orig,'public-domain',breath['creator'],breath['sourceUrl'],breath['rightsEvidence'],breath['conditions'],77))
    dump(out/'references/breath-short-band.json',dict(version=1,fft=256,hop=64,power=fine.tolist(),sourceSha256=sha(orig),engineSha256=sha(pathlib.Path(__file__).with_name('acoustic_craft.py'))))
    variants={
      'neutral':dict(duration=1.,gain=1.,flow=[[0,0],[.12,.65],[.48,1],[.82,.68],[1,0]],high=1.,seed=77),
      'restrained':dict(duration=1.35,gain=.65,flow=[[0,0],[.18,.6],[.53,1],[.87,.35],[1,0]],high=.55,seed=78),
      'urgent':dict(duration=.78,gain=1.25,flow=[[0,0],[.07,1],[.35,.85],[.63,1],[.88,.4],[1,0]],high=1.35,seed=79)}
    breathWaves={};times={}
    for name,v in variants.items():
        t=time.perf_counter();u,z=synthesize(dict(model=model,seed=v['seed'],controls={}),{'duration':v['duration']})
        n=(len(u)+63)//64+1
        power=np.stack([normalized(fine[:,i],n) for i in range(fine.shape[1])],axis=1)
        power[:,1:]*=v['high']**2
        def make():
            return fade(candidate(u,z,power,v['seed'])*curve(v['flow'],np.linspace(0,1,len(u)))*v['gain'])
        s=make();assert np.array_equal(s,make()) and np.isfinite(s).all()
        breathWaves[name]=s;times[name]=time.perf_counter()-t
    rawCandidate=candidate(a,b,fine,77)
    bg=.7/max(max(abs(v)) for v in [x,heldbreath,a+b,rawCandidate,*breathWaves.values()])
    for name,v in {'recorded':x,'holdout':heldbreath,'baseline':a+b,'short-band':rawCandidate,**breathWaves}.items():
        save(out/'references'/('breath-'+name+'-raw.wav'),v)
    for name,v in {'recorded':x,'holdout':heldbreath,'baseline':a+b,'short-band':candidate(a,b,fine,77),**breathWaves}.items():
        save(out/'references'/('breath-'+name+'.wav'),v*bg)
    for name,v in breathWaves.items():
        items.append(sample(out,'breath-'+name,v*bg,'public-domain',breath['creator'],breath['sourceUrl'],breath['rightsEvidence'],'Derived stochastic resynthesis of documentary breathing; direction unknown; not recording replay'))
    # Reuse the qualified friction model without altering prior package.
    friction=prior/'authoring/packages/friction';dest=out/'packages/friction';shutil.copytree(friction,dest)
    models.append(dict(id='friction',path='packages/friction/package.json',sha256=sha(dest/'package.json')))
    dump(out/'inputs.json',dict(models=models,samples=items,metalGain=g,breathGain=bg,metalFrames=len(metalControls['recorded']),breathVariants=variants,breathFrames={k:len(v) for k,v in breathWaves.items()},
      timings=dict(metalPrepareRender=metalSeconds,breathPrepare=breathPrep,breathVariants=times,wall=time.perf_counter()-start,parentMaxRssKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,childMaxRssKiB=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss),
      breathComparisonGainDb=20*np.log10(bg),metalMetrics={k:metrics(v) for k,v in metalControls.items()},breathMetrics={k:metrics(v) for k,v in breathWaves.items()},
      metalCrossEvent={k:err(y,v) for k,v in metalControls.items() if k not in ('recorded','holdout')},
      breathingDirection='unknown',rights='CC BY smithy control separate from CC0/public-domain catalog; attribution in acquisition receipt. No production approval.'))
if __name__=='__main__':main(*sys.argv[1:])
