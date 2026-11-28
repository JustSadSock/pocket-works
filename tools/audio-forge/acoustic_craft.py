"""Bounded multiresolution experiment; baseline engine remains unchanged.
Short high-band stochastic residual is an independently editable analysis model,
not source waveform replay. Compare fit and untouched cross-event transfer.
"""
import json, pathlib, shutil, subprocess, sys, tempfile, time, resource, wave, os
import numpy as np
from scipy.signal import stft, istft
from acoustic_resynthesis import SR, analyze, render, decode, select_event, descriptors, distance, save, sha
from acoustic_authoring import load_package, synthesize
N=256; H=64
B=np.array([2000,4000,8000,12000,18000,24001])
def spec(x):
    return stft(x,SR,nperseg=N,noverlap=N-H,boundary='zeros',padded=True)
def power(z,f):
    return np.array([(abs(z[(f>=a)&(f<b)])**2).sum(axis=0) for a,b in zip(B[:-1],B[1:])]).T
def extract(x,tonal):
    f,_,z=spec(x);_,_,t=spec(tonal)
    # Power subtraction is approximate, not source separation. Retain only band envelopes, no phases.
    return np.maximum(power(z,f)-power(t,f),0)
def candidate(tonal,residual,model,seed):
    f,_,z=spec(residual);rng=np.random.default_rng(seed)
    assert model.shape==(z.shape[1],len(B)-1) and np.isfinite(model).all() and np.min(model)>=0
    for k,(lo,hi) in enumerate(zip(B[:-1],B[1:])):
        mask=(f>=lo)&(f<hi);n=int(mask.sum())
        if n:
            new=np.sqrt(model[:,k]/n)[None,:]*np.exp(1j*rng.uniform(0,2*np.pi,(n,z.shape[1])))
            # Blend only around the low/high boundary, preserving existing low-frequency detail.
            blend=np.clip((f[mask]-2000)/800,0,1)[:,None]
            z[mask]=(1-blend)*z[mask]+blend*new
    z[-1]=z[-1].real
    _,y=istft(z,SR,nperseg=N,noverlap=N-H,boundary=True)
    y=y[:len(tonal)]
    fade=np.minimum(1,np.minimum(np.arange(len(y))/24,(len(y)-1-np.arange(len(y)))/240))
    return tonal+y*fade
def rms(x):return float(np.sqrt(np.mean(x*x))) if len(x) else 0.
def metrics(x):
    f,_,z=spec(x);p=power(z,f);total=np.sum(x*x)
    e=np.array([np.sum(x[k:k+48]**2) for k in range(0,len(x),48)])
    cum=np.cumsum(e)/max(e.sum(),1e-20)
    return dict(rms=rms(x),peak=float(max(abs(x))),energyTimesMs=[int(np.searchsorted(cum,v)) for v in (.1,.5,.9)],
        earlyEnergy=float(np.sum(x[:960]**2)/max(total,1e-20)),highBandPower=p.sum(axis=0).tolist())
def err(x,y):
    f,_,z=spec(x);_,_,w=spec(y);p=power(z,f);q=power(w,f);n=max(len(p),len(q))
    p=np.pad(p,((0,n-len(p)),(0,0)));q=np.pad(q,((0,n-len(q)),(0,0)))
    return dict(highBandTimeL1=float(np.sum(abs(p-q))/max(np.sum(p),1e-20)),
        onset20msError=abs(metrics(x)['earlyEnergy']-metrics(y)['earlyEnergy']),
        descriptorDistance=distance(descriptors(x),descriptors(y)))
def dump(p,x):p.write_text(json.dumps(x,indent=2)+'\n')
def clips(out,items):
    g=min(1,.8/max(max(abs(v)) for v in items.values()))
    hashes={k:save(out/(k+'.wav'),v*g) for k,v in items.items()}
    n=max(map(len,items.values()));level=min(np.linalg.norm(v)/np.sqrt(n) for v in items.values())
    matched={k:np.pad(v,(0,n-len(v)))*level/max(np.linalg.norm(v)/np.sqrt(n),1e-20) for k,v in items.items()}
    mg=min(1,.8/max(max(abs(v)) for v in matched.values()))
    hashes.update({k+'-matched':save(out/(k+'-matched.wav'),v*mg) for k,v in matched.items()})
    return dict(fixedGain=g,matchedRms=level*mg,hashes=hashes)
def study(x,y,out):
    out.mkdir();t=time.perf_counter();m=analyze(x);prep=time.perf_counter()-t;t=time.perf_counter()
    a,b=render(m,914);base=a+b;renderTime=time.perf_counter()-t
    fine=extract(x,a);new=candidate(a,b,fine,914)
    assert np.array_equal(new,candidate(a,b,fine,914))
    assert np.isfinite(new).all()
    dump(out/'short-band-model.json',dict(version=1,fft=N,hop=H,bands=B.tolist(),power=fine.tolist()))
    # Refit held-out event separately; cross-event prediction uses only train features.
    hm=analyze(y);c,d=render(hm,914);heldnew=candidate(c,d,extract(y,c),914)
    edits={'duration':1.25,'noiseMix':.8,'excitation':[[0,.5],[.35,1],[1,.2]],'noiseBands':{'7':[[0,1],[1,.3]]}}
    if m['tracks']:edits['tracks']={'0':{'frequency':[[0,1],[1,.8]],'amplitude':[[0,1],[1,.5]]}}
    u,v=synthesize(dict(model=m,controls={},seed=914),edits)
    # Independent noise shape/temporal microstructure transfer, using donor's normalized envelope.
    donor=extract(y,c);axis=np.linspace(0,1,len(fine))
    donor=np.stack([np.interp(axis,np.linspace(0,1,len(donor)),donor[:,i]) for i in range(donor.shape[1])],axis=1)
    donor*=fine.sum()/max(donor.sum(),1e-20)
    hybrid=candidate(a,b,.5*fine+.5*donor,914)
    items=dict(reference=x,baseline=base,candidate=new,holdout=y,holdout_baseline=c+d,holdout_candidate=heldnew,edited=u+v,hybrid=hybrid)
    variants={'time':{'duration':1.25},'noise':{'noiseMix':.5,'noiseBands':{'7':[[0,1],[1,.25]]}},'excitation':{'excitation':[[0,.3],[.35,1],[1,.1]]}}
    if m['tracks']:variants['resonance']={'tracks':{'0':{'frequency':[[0,1],[1,.8]],'amplitude':[[0,1],[1,.5]]}}}
    for key,control in variants.items():items['variant_'+key]=sum(synthesize(dict(model=m,controls={},seed=914),control))
    # Isolate high-band sharpness change while keeping the underlying resonant model fixed.
    sharp=fine.copy();sharp[:,2:]*=.35
    items['variant_soft_high']=candidate(a,b,sharp,914)
    return dict(fit={'baseline':err(x,base),'candidate':err(x,new)},
        holdoutFit={'baseline':err(y,c+d),'candidate':err(y,heldnew)},
        crossEvent={'baseline':err(y,base),'candidate':err(y,new)},metrics={k:metrics(v) for k,v in items.items()},
        controls=edits,isolatedControls=variants,preparationSeconds=prep,baselineRenderSeconds=renderTime,**clips(out,items))
def restore(root,out):
    original=root/'authoring/packages/friction';p=load_package(original/'package.json')
    n=p['model']['frames'];edits={'duration':1.2,'noiseMix':.7}
    a,b=synthesize(p,edits,914);expected=np.pad((a+b)[:n],(0,max(0,n-len(a))))
    start=time.perf_counter()
    with tempfile.TemporaryDirectory(prefix='acoustic-clean-') as tmp:
        tmp=pathlib.Path(tmp);package=tmp/'package';shutil.copytree(original,package)
        engine=tmp/'engine';engine.mkdir()
        for name in ('acoustic_authoring.py','acoustic_resynthesis.py'):
            shutil.copyfile(pathlib.Path(__file__).parent/name,engine/name)
        command=[sys.executable,'-I','-c','import sys,runpy;sys.path.insert(0,sys.argv.pop(1));sys.argv[0]=sys.argv.pop(1);runpy.run_path(sys.argv[0],run_name="__main__")',str(engine),str(engine/'acoustic_authoring.py'),str(package/'package.json'),'914',json.dumps(edits),'mix',str(n)]
        env={'PATH':os.environ['PATH'],'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1','PYTHONNOUSERSITE':'1'}
        def run(cmd):return subprocess.run(cmd,cwd=tmp,env=env,capture_output=True,timeout=45)
        result=run(command);assert result.returncode==0,result.stderr.decode()
        assert result.stdout==expected.astype('<f8').tobytes()
        assert run(command).stdout==result.stdout
        invalid=command.copy();invalid[-3]='{"duration":-1}';assert run(invalid).returncode!=0
        invalid=command.copy();invalid[-1]=str(SR*13);assert run(invalid).returncode!=0
        dependency=package/p['dependencies'][0]['path'];data=dependency.read_bytes();dependency.write_bytes(b'tamper')
        assert run(command).returncode!=0;dependency.write_bytes(data)
        f=package/'package.json';bad=json.loads(f.read_text());bad['dependencies'][0]['path']='../escape';dump(f,bad)
        assert run(command).returncode!=0
    return dict(exact=True,isolatedInterpreter=True,dependencyVersions=p['engine'],controls=edits,
        sourceTamperRejected=True,escapeRejected=True,invalidControlsRejected=True,oversizedLayerRejected=True,wallSeconds=time.perf_counter()-start,
        caveat='Fresh isolated process and copied engine/source files; same pinned CI interpreter and site packages, not a second OS.')
def main(root,instrument):
    start=time.perf_counter();root=pathlib.Path(root);out=root/'craft';out.mkdir()
    sources=json.loads((root/'report.json').read_text())['sources'];report={}
    for group in sorted({s['group'] for s in sources}):
        pair=[next(s for s in sources if s['group']==group and s['split']==split) for split in ('train','holdout')]
        x,y=[select_event(decode(root/'originals'/s['file']))[0] for s in pair]
        report[group]=study(x,y,out/group)
    receipt=next(e for e in json.loads((root/'documentary/documentary-receipts.json').read_text()) if e['kind']=='breathing')
    if receipt['status']=='acquired' and len(receipt.get('windows',[]))>=2:
        x=decode(root/'documentary'/receipt['file']);a,b=receipt['windows'][:2]
        report['breathing']=study(x[a[0]:a[1]],x[b[0]:b[1]],out/'breathing')
        report['breathing']['label']='Documentary breathing windows; direction unknown'
    else:report['breathing']={'blocked':receipt}
    # Actual existing recorded instrument backend output, not a new composition.
    instrument=pathlib.Path(instrument);x=decode(instrument/'expression/flute-expression-dry.wav');y=decode(instrument/'expression/flute-expression-ornamented.wav')
    x=select_event(x,.45)[0];y=select_event(y,.45)[0]
    report['instrument']=study(x,y,out/'flute-attack')
    report['instrument']['scope']='Recorded performance backend dry vs ornamented first event, same score; not independent instrument recording'
    report['instrument']['sourceHashes']={n:sha(instrument/'expression'/n) for n in ('flute-expression-dry.wav','flute-expression-ornamented.wav')}
    report['restore']=restore(root,out)
    report['wallSeconds']=time.perf_counter()-start;report['parentMaxRssKiB']=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    report['childMaxRssKiB']=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss
    dump(out/'craft-report.json',report)
if __name__=='__main__':main(*sys.argv[1:])
