"""Portable offline hybrid and organic asset authoring. No catalog policy changes.
Commands:
 pack-metal ORIGINAL MODEL.json ATTRIBUTION.json PACKAGE
 metal PACKAGE RECIPE.json OUTPUT_DIR
 organic PACKAGE RECIPE.json OUTPUT_DIR
 qualify PRIOR_ARCHIVE OUTPUT_DIR
"""
import hashlib,json,pathlib,shutil,subprocess,sys,tempfile,time,resource,os,wave
import numpy as np
from sound_craft import ROOT,FILES,pin,read,dump,fade,pad,write_stems,organic
from acoustic_authoring import local_file,bounded,synthesize,engines
from acoustic_resynthesis import SR,sha,decode,save
ENGINE_FILES=(*FILES,'production_authoring.py')
def engine():
    return dict(core=pin(),authoring=sha(pathlib.Path(__file__)),environment=engines())
def integer(x,lo,hi):
    if type(x) is not int or not lo<=x<=hi:raise ValueError('Invalid frame/seed integer')
    return x
def rights_check(r):
    if r.get('license') not in ('CC-BY-4.0','CC0-1.0','public-domain'):raise ValueError('Unsupported research source license')
    for k in ('creator','sourceUrl','changes','sha256'):
        if not isinstance(r.get(k),str) or not r[k].strip():raise ValueError('Missing attribution '+k)
    if not r['sourceUrl'].startswith('https://'):raise ValueError('Invalid source URL')
    if r['license']=='CC-BY-4.0' and (r.get('derivativeLicense')!='CC-BY-4.0' or r.get('licenseUrl')!='https://creativecommons.org/licenses/by/4.0/'):
        raise ValueError('CC BY derivative attribution required')
    if len(r['sha256'])!=64:raise ValueError('Invalid source pin')
def pack_metal(original,model,attribution,out):
    rights=read(attribution);rights_check(rights)
    if sha(original)!=rights['sha256']:raise ValueError('Source identity mismatch')
    if original.suffix.lower() not in ('.ogg','.wav','.flac'):raise ValueError('Unsupported source')
    out.mkdir(parents=True)
    source='original'+original.suffix.lower()
    shutil.copyfile(original,out/source);shutil.copyfile(model,out/'model.json');shutil.copyfile(attribution,out/'ATTRIBUTION.json')
    dump(out/'package.json',dict(version=1,engine=engine(),approval='research-only',source=source,
        dependencies={f:sha(out/f) for f in (source,'model.json','ATTRIBUTION.json')},
        scope='Recorded attack plus independently chosen acoustic model; no production admission'))
def load_metal(p):
    p=p.resolve();m=read(p/'package.json')
    if m.get('version')!=1 or m.get('engine')!=engine() or m.get('approval')!='research-only':raise ValueError('Unpinned package')
    if set(m['dependencies'])!={m['source'],'model.json','ATTRIBUTION.json'}:raise ValueError('Invalid package inventory')
    for f,h in m['dependencies'].items():
        if sha(local_file(p,f))!=h:raise ValueError('Dependency checksum mismatch')
    rights=read(p/'ATTRIBUTION.json');rights_check(rights)
    if sha(p/m['source'])!=rights['sha256']:raise ValueError('Attribution/source mismatch')
    raw=decode(p/m['source'])
    a,b=rights['sourceWindowFrames'];integer(a,0,len(raw)-1);integer(b,a+2048,min(len(raw),a+SR*12))
    x=fade(raw[a:b]);return x,read(p/'model.json'),rights,m
def metal(p,recipe,out):
    start=time.perf_counter();c=read(recipe)
    if set(c)!={'version','seed','frames','attackFrames','crossfadeFrames','controls','microcontacts','outputGain'} or c['version']!=1:raise ValueError('Invalid hybrid recipe')
    x,m,rights,package=load_metal(p)
    n=integer(c['frames'],2048,SR*12);cut=integer(c['attackFrames'],1,min(len(x)-1,n-1))
    cross=integer(c['crossfadeFrames'],1,min(len(x)-cut,n-cut))
    seed=integer(c['seed'],0,2**32-1);gain=bounded(c['outputGain'],0,4)
    if not isinstance(c['controls'],dict):raise ValueError('Invalid acoustic controls')
    a,b=synthesize(dict(model=m,seed=seed,controls={}),c['controls'])
    if max(len(x),len(a),len(b))>n:raise ValueError('Explicit frames must fit source and modeled body')
    mask=np.clip((np.arange(n)-cut)/cross,0,1)
    stems=dict(attack=pad(x,n)*(1-mask),body=pad(a,n)*mask,texture=pad(b,n)*mask)
    contacts=c['microcontacts']
    if not isinstance(contacts,list) or len(contacts)>16:raise ValueError('Invalid secondary contacts')
    if contacts:
        micro=np.zeros(n)
        for v in contacts:
            if set(v)!={'atFrame','frames','gain','seed','controls'}:raise ValueError('Unknown microcontact control')
            at=integer(v['atFrame'],cut+cross,n-1);length=integer(v['frames'],96,SR)
            level=bounded(v['gain'],0,2);s=integer(v['seed'],0,2**32-1)
            u,z=synthesize(dict(model=m,seed=s,controls={}),v['controls'])
            tick=fade((u+z)[:min(len(u),length)])
            length=min(len(tick),n-at);micro[at:at+length]+=tick[:length]*level
        stems['microimpact']=micro
    assert np.array_equal(sum(stems.values())[:cut],pad(x,n)[:cut])
    out.mkdir(parents=True)
    hashes=write_stems(out,'hybrid',stems,gain)
    dump(out/'receipt.json',dict(approval='research-only',recipeSha256=sha(recipe),packageSha256=sha(p/'package.json'),
        engine=engine(),files=hashes,frames=n,attribution={**rights,'additionalChanges':'Recorded attack crossfaded with independently controlled acoustic resynthesis and optional authored microcontacts; see recipe.'},
        wallSeconds=time.perf_counter()-start,maxRssKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss))
    shutil.copyfile(recipe,out/'recipe.json')
    shutil.copyfile(p/'ATTRIBUTION.json',out/'ATTRIBUTION.json')
    return hashes
def organic_asset(p,recipe,out):
    start=time.perf_counter();c=read(recipe)
    x=organic(p,c)*c['outputGain']
    out.mkdir(parents=True);sample=out/'gesture.wav';save(sample,x)
    rights=read(p/'RIGHTS.json')
    if rights['license'] not in ('CC0-1.0','public-domain'):raise ValueError('Not admitted to CC0/public-domain sample path')
    entry=dict(id='authored-organic',path='gesture.wav',sha256=sha(sample),license=rights['license'],creator=rights['creator'],
        sourceUrl=rights['sourceUrl'],rightsEvidence=rights['rightsEvidence'],provenance='Offline stochastic resynthesis of pinned breathing model; direction unknown; not source replay; recipe and package receipts retained.',
        redistribution=True,title='Authored organic gesture',tags=['organic','research','resynthesis'])
    d=len(x)/SR
    manifest=dict(version=2,samples=[entry],jobs=[dict(type='recipe',name='organic-context',output='rendered.wav',
        recipe=dict(version=1,intent='Individual organic gesture, direction unknown; offline generated dependency',duration=d,seed=310,
        layers=[dict(id='gesture',type='sample',source=entry['id'],duration=d,gain=.8,pan=.15,envelope=[[0,1],[d,1]])]))])
    dump(out/'manifest.json',manifest);shutil.copyfile(recipe,out/'recipe.json')
    dump(out/'receipt.json',dict(approval='research-only',packageSha256=sha(p/'authoring.json'),recipeSha256=sha(recipe),engine=pin(),sample=entry,
        frames=len(x),peak=float(np.max(abs(x))),rms=float(np.sqrt(np.mean(x*x))),wallSeconds=time.perf_counter()-start,
        maxRssKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,scope='Offline generated sample dependency, no real-time synthesis; direction unknown.'))
def frames(p):
    with wave.open(str(p),'rb') as w:return w.getnframes()
def pcm(p):
    with wave.open(str(p),'rb') as w:
        assert w.getsampwidth()==2 and w.getframerate()==SR
        return w.getnchannels(),np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32)
def qualify(prior,out):
    start=time.perf_counter();prior=prior.resolve();out=out.resolve();out.mkdir(parents=True)
    ledger=read(prior/'archive-sha256.json')
    assert len(ledger)==508
    for f,h in ledger.items():assert sha(local_file(prior,f))==h,f
    dump(out/'previous-native-receipt.json',ledger)
    smith=prior/'sound-craft/smithy';rep=read(smith/'report.json');rights=read(smith/'ATTRIBUTION.json')
    package=out/'metal-package';pack_metal(smith/rights['file'],smith/'model.json',smith/'ATTRIBUTION.json',package)
    n=frames(smith/'direct.wav');recipes={}
    for name in ('reference-tail','long-resonance','secondary-contacts'):
        recipe=dict(version=1,seed=914,frames=n,attackFrames=rep['attackFrames'],crossfadeFrames=rep['crossfadeFrames'],
            controls=rep['controls']['reference-tail' if name=='secondary-contacts' else name],outputGain=float(rep['comparisonGain']),microcontacts=[])
        if name=='secondary-contacts':
            recipe['microcontacts']=[dict(atFrame=int(a),frames=1920,gain=g,seed=914,controls=rep['controls']['reference-tail']) for a,g in zip(rep['microimpact']['offsetsFrames'],rep['microimpact']['gains']) if a<n]
        f=out/(name+'.json');dump(f,recipe);recipes[name]=f
    env={'PATH':os.environ['PATH'],'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1','PYTHONNOUSERSITE':'1'}
    exact={}
    with tempfile.TemporaryDirectory(prefix='forge-production-') as tmp:
        tmp=pathlib.Path(tmp);eng=tmp/'engine';eng.mkdir()
        for f in ENGINE_FILES:shutil.copyfile(ROOT/f,eng/f)
        shutil.copytree(package,tmp/'package')
        command=[sys.executable,'-I','-c','import sys,runpy;sys.path.insert(0,sys.argv.pop(1));sys.argv[0]=sys.argv.pop(1);runpy.run_path(sys.argv[0],run_name="__main__")',str(eng),str(eng/'production_authoring.py')]
        def run(args,ok=True):
            q=subprocess.run([*command,*map(str,args)],cwd=tmp,env=env,capture_output=True,timeout=60)
            if ok and q.returncode:raise RuntimeError(q.stderr.decode())
            if not ok and not q.returncode:raise ValueError('Invalid input accepted')
        for name,f in recipes.items():
            copied=tmp/(name+'.json');shutil.copyfile(f,copied);target=tmp/name
            run(['metal',tmp/'package',copied,target])
            receipt=read(target/'receipt.json')
            for stem,h in receipt['files'].items():
                assert h==sha(smith/(name+'-'+stem+'.wav')),name+' '+stem
            shutil.copytree(target,out/name);exact[name]=receipt['files']
        bad=read(recipes['reference-tail']);bad['crossfadeFrames']=0;dump(tmp/'bad.json',bad)
        run(['metal',tmp/'package',tmp/'bad.json',tmp/'invalid'],False)
        original=tmp/'package'/read(tmp/'package/package.json')['source'];original.write_bytes(b'tamper')
        run(['metal',tmp/'package',tmp/'reference-tail.json',tmp/'tampered'],False)
        organic_results={}
        for name in ('breathing-man','ujjayi'):
            archived=prior/'sound-craft'/name
            dest=out/(name+'-package');shutil.copytree(archived/'model',dest)
            c=read(archived/'steady.json')
            c.update(seed=310,duration=1.12,flow=[[0,0],[.14,.55],[.38,.93],[.62,.65],[.82,.8],[1,0]],
                highBands=[[[0,.8],[.4,v],[1,.25]] for v in (.75,1.1,.8,.6,.45)],noiseMix=.92,modalMix=.8,outputGain=float(c['outputGain']*.5))
            f=out/(name+'-custom.json');dump(f,c)
            folder=out/(name+'-authored');organic_asset(dest,f,folder)
            isolated=tmp/(name+'-model');shutil.copytree(dest,isolated)
            run(['organic',isolated,f,tmp/(name+'-render')])
            assert sha(folder/'gesture.wav')==sha(tmp/(name+'-render')/'gesture.wav')
            cmd=['node',str(ROOT/'run_manifest.mjs'),'--manifest',str(folder/'manifest.json'),'--base',str(folder)]
            t=time.perf_counter();subprocess.run(cmd,check=True,timeout=90)
            h=sha(folder/'rendered.wav');subprocess.run(cmd,check=True,timeout=90)
            assert sha(folder/'rendered.wav')==h
            ch,a=pcm(folder/'rendered.wav');assert ch==2 and np.any(a) and max(abs(a))<32768
            organic_results[name]=dict(generated=sha(folder/'gesture.wav'),manifestExport=h,exactIsolated=True,exactManifestRepeat=True,manifestSeconds=time.perf_counter()-t)
    code=out/'engine';code.mkdir()
    for f in ENGINE_FILES:shutil.copyfile(ROOT/f,code/f)
    dump(out/'report.json',dict(priorHashes=len(ledger),metalExact=exact,invalidControlRejected=True,sourceTamperRejected=True,
        organic=organic_results,wallSeconds=time.perf_counter()-start,parentMaxRssKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
        childMaxRssKiB=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss,approval='research-only'))
if __name__=='__main__':
    cmd,*args=sys.argv[1:]
    {'pack-metal':pack_metal,'metal':metal,'organic':organic_asset,'qualify':qualify}[cmd](*map(pathlib.Path,args))
