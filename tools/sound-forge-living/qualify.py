"""Bounded living acoustics and extended musical development, no new audio backend."""
import hashlib,json,pathlib,shutil,sys,tempfile,zipfile
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'sound-forge-showcase'))
from render import sources,render,check,readpcm,unpack
from global_author import UniversalPack,frames,secs,SR,load,put,sha,require,local
from source_pack import safe_decode,write_mono
from environment import build_scene,schedule
PINS={'field.zip':'cdf140e5926edd63ea2de73260e6b364bfdc4cc75ab9f516de8c8320d0e478c6','showcase.zip':'40a7aaeabc2cb546fef2a6f8d1fd363cebd56cb27e7e0b56bd41ec49a7b49b31'}
FROZEN={'sunward-trail.wav':'d5a3139f48bf26a2bdde7da33dc558870710188dcdd95e3035f6114241581de2','iron-and-dawn.wav':'6af6da3c29fcb7346dfb36ff4db4c5772a602a7ce7ba6eff8608fbfde02e4d15','last-table.wav':'80c2609d73cb632da97ec08639ec920ecba8ffbe5460c1bd9aa5aa9d7a6f0e86','after-the-signal.wav':'a52986ed13544059249100a4c0702b11ca841ac442a078989ff82cfe9659a51b'}
def field_bank(archive,out):
    unpack(archive/'field.zip',out/'field');field=out/'field';e=next(e for e in load(field/'manifest.json')['samples'] if e['id']=='stockholm-rain')
    src=local(field,e['path']);require(sha(src)==e['sha256']=='cbfd7b7504bc4e53d6e56ac8d933ba56f97cc28f15a46800c74c2d8eccb3fa89' and e['license']=='public-domain' and e['redistribution'] is True,'Rain provenance')
    x,diag=safe_decode(src);require(18.8<len(x)/SR<20,'Rain source duration')
    # One shared original rain/thunder recording. No fake independent recorded take claim.
    gain=.65/max(abs(x));target=out/'rain.wav';write_mono(target,x*gain)
    entry=dict(e,id='environment-rain',path='derived/rain.wav',sha256=sha(target),provenance=e['id'],tags=['recorded-rain','thunder','research-only'])
    put(out/'field-receipt.json',dict(original=e,ingest=diag,normalizationGain=gain,derivedSHA256=sha(target),seconds=len(x)/SR))
    return {'rain':dict(entry=entry,file=target,seconds=len(x)/SR)}
def scene_check(scene,out,repeat,alternate):
    report=load(out/'mix-receipt.json');a=readpcm(out/'master.wav');stems={s:readpcm(out/('stem-'+s+'.wav')) for s in report['stems']}
    require(len(a)==2*frames(scene['duration']) and np.array_equal(a,sum(stems.values())) and np.max(abs(a))<32768,'Scene stem sum/clipping')
    require(set(stems)=={'footfalls','rain','wind','weather'} and all(np.any(v) and np.max(abs(v))<32768 for v in stems.values()),'Scene stem admission')
    for name in ['master.wav']+['stem-'+s+'.wav' for s in stems]:require(sha(out/name)==sha(repeat/name),'Scene not deterministic')
    graph=load(out/'global-actions.json');plan=load(out/'environment-plan.json')
    require(len(graph['events'])==16 and len(graph['actions'])==16,'Action count')
    require(plan==load(alternate/'environment-plan.json') and graph==load(alternate/'global-actions.json'),'Partition altered global plan')
    partitionError=int(np.max(abs(a-readpcm(alternate/'master.wav'))));require(partitionError<=1,'Partition altered audio')
    pause=stems['footfalls'][2*frames(8.2):2*frames(17.9)];require(not np.any(pause),'Unexpected local action in pause')
    bed=(stems['rain']+stems['wind']).reshape(-1,2).astype(float)/32768
    rms=lambda x:float(np.sqrt(np.mean(x*x)))
    windows=[rms(bed[k:k+SR//2]) for k in range(SR//2,len(bed)-SR//2,SR//2)]
    require(min(windows)>1e-5,'Background gap')
    seams=[]
    for id in sorted({r['sourceId'] for r in plan if not r.get('independentEmitter')}):
        rows=[r for r in plan if r['sourceId']==id];require(rows[0]['atFrame']==0 and rows[-1]['endFrame']==frames(scene['duration']),'Layer duration')
        for u,v in zip(rows,rows[1:]):
            require(u['endFrame']-v['atFrame']==u['fadeOutFrames']==v['fadeInFrames'],'Invalid overlap')
            k=v['atFrame'];delta=np.abs(np.diff(bed[max(0,k-2400):min(len(bed),k+2400)],axis=0));jump=float(np.max(abs(bed[k]-bed[k-1])));p99=float(np.quantile(delta,.99));require(jump<=p99*4+.0005,'Boundary transient')
            seams.append(dict(source=id,frame=k,jump=jump,localDerivativeP99=p99,overlapFrames=v['fadeInFrames']))
    return dict(title=scene['title'],seconds=scene['duration'],actions=len(graph['actions']),events=len(graph['events']),backgroundSegments=len([r for r in plan if not r.get('independentEmitter')]),independentEmitters=len([r for r in plan if r.get('independentEmitter')]),stems=list(stems),operations=len(report['operations']),peak=int(np.max(abs(a))),rmsDbfs=20*np.log10(rms(a/32768.)),pauseBedRmsDbfs=20*np.log10(rms(bed[frames(8.2):frames(17.9)])),minimumHalfSecondBedRmsDbfs=20*np.log10(min(windows)),partitionMaxLsb=partitionError,seams=seams,sha256=sha(out/'master.wav'),deterministic=True,exactStemSum=True,approval='research-only')
def main(archive,out):
    out.mkdir();inputs=out/'inputs';inputs.mkdir()
    for name,digest in PINS.items():require(sha(archive/name)==digest,'Frozen archive '+name)
    with zipfile.ZipFile(archive/'showcase.zip') as z:
        require(set(z.namelist())==set(FROZEN),'Unexpected original review files')
        for name,digest in FROZEN.items():require(hashlib.sha256(z.read(name)).hexdigest()==digest,'Original showcase changed')
    music=sources(inputs,archive);transfer=inputs/'transfer'
    lock=HERE.parent/'sound-forge-composable'/'source-lock.json';pack=UniversalPack(lock,sha(lock),transfer/'archives',inputs/'causal-pack')
    bank=field_bank(archive,inputs);scene=load(HERE/'scene.json');piece=load(HERE/'iron-extended.json')
    require(20<=scene['duration']<=30 and 55<=piece['duration']<=75,'Duration limits')
    review=out/'review';review.mkdir()
    with tempfile.TemporaryDirectory() as t:
        t=pathlib.Path(t);build_scene(pack,scene,bank,out/'environment');build_scene(pack,scene,bank,t/'environment');build_scene(pack,scene,bank,t/'repartition',2.7)
        a=scene_check(scene,out/'environment',t/'environment',t/'repartition')
        # Independent background plan does not depend on the action graph. Remove all but one action;
        # compare actual environment stems with the ordinary scene (not just the schedule).
        import copy
        paused=copy.deepcopy(scene);paused['actors'][0]['actions']=paused['actors'][0]['actions'][:1]
        build_scene(pack,paused,bank,t/'paused')
        require(load(t/'paused'/'environment-plan.json')==load(out/'environment'/'environment-plan.json'),'Environment depends on actions')
        for stem in ('rain','wind','weather'):
            require(sha(t/'paused'/('stem-'+stem+'.wav'))==sha(out/'environment'/('stem-'+stem+'.wav')),'Environment PCM depends on actions')
        a['independentActionControl']=True
        render(piece,music,out/'music',window=8);render(piece,music,t/'music',window=8);b=check(piece,out/'music',t/'music')
    for src,name in [(out/'environment','under-the-eaves.wav'),(out/'music','iron-and-dawn-extended.wav')]:shutil.copyfile(src/'master.wav',review/name)
    report=dict(environment=a,music=b,frozenShowcaseVerified=True,artisticApproval=False)
    put(out/'qualification.json',report);print(json.dumps(report,indent=2));put(out/'inventory.json',{str(f.relative_to(out)):sha(f) for f in sorted(out.rglob('*')) if f.is_file() and not f.is_relative_to(inputs)})
if __name__=='__main__':main(pathlib.Path(sys.argv[1]).resolve(),pathlib.Path(sys.argv[2]).resolve())
