"""Independent native PCM audit plus shared-RMS method comparisons."""
import sys,pathlib,json,wave,hashlib
import numpy as np
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):
    with wave.open(str(p),'rb') as w:
        assert w.getframerate()==48000 and w.getsampwidth()==2 and w.getnchannels() in (1,2)
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32).reshape(-1,w.getnchannels())
    assert len(x) and np.max(abs(x))<32768 and np.any(x),p
    return x
def mono(p):
    x=read(p)/32767.
    return x[:,0] if x.shape[1]==1 else x.mean(axis=1)*np.sqrt(2)
def rms(x):return float(np.sqrt(np.mean(x*x)))
def write(p,x):
    assert np.max(abs(x))<1
    with wave.open(str(p),'wb') as w:
        w.setparams((1,2,48000,0,'NONE','not compressed'));w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
def main(root):
    p=pathlib.Path(root);r=json.loads((p/'production-report.json').read_text());comparison={}
    for name,e in r['jobs'].items():
        d=p/'production'/name;m=read(d/'master.wav')
        for k,h in e['files'].items():assert sha(d/k)==h,(name,k)
        recipe=next(j['recipe'] for j in json.loads((p/'manifest.json').read_text())['jobs'] if j['name']==name)
        stems={l['id']:read(d/(l['id']+'.wav')) for l in recipe['layers']}
        assert np.array_equal(m,sum(stems.values())),name
        if e['ablation']:
            assert np.array_equal(m-stems[e['ablation']],read(d/'without.wav'))
        if any(l['type']=='acoustic' for l in recipe['layers']):assert sha(d/'cli.wav')==sha(d/'master.wav')
    cases={'metal':{**{k:p/'references'/('metal-'+k+'.wav') for k in ('recorded','holdout','procedural','baseline','short-band')},'hybrid':p/'production/metal-hybrid/master.wav'},
      'breathing':{k:p/'references'/('breath-'+k+'.wav') for k in ('recorded','holdout','baseline','short-band','neutral','restrained','urgent')}}
    d=p/'matched-methods';d.mkdir()
    for name,files in cases.items():
        x={k:mono(f) for k,f in files.items()};n=max(map(len,x.values()))
        x={k:np.pad(v,(0,n-len(v))) for k,v in x.items()}
        level=min(rms(v) for v in x.values());q={k:v*level/max(rms(v),1e-12) for k,v in x.items()}
        gain=min(1,.8/max(max(abs(v)) for v in q.values()))
        for k,v in q.items():write(d/(name+'-'+k+'.wav'),v*gain)
        comparison[name]={'fixedGainRms':{k:rms(v) for k,v in x.items()},'matchedRms':level*gain,'frames':n}
    allwav=list(p.rglob('*.wav'))
    for f in allwav:read(f)
    (p/'independent-report.json').write_text(json.dumps({'wavCount':len(allwav),'exactStems':len(r['jobs']),'comparisons':comparison,'scope':'PCM and RMS verification only; not perceptual judgement'},indent=2)+'\n')
if __name__=='__main__':main(sys.argv[1])
