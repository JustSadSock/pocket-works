"""Native offline qualification, including re-partition and portable replay."""
import copy,json,pathlib,shutil,subprocess,sys,tempfile,wave
import numpy as np
from global_author import UniversalPack,SafePiano,action_graph,score_plan,build_acoustic,build_piano,invoke,operation_path,manifest,frames,SR,load,put,sha
HERE=pathlib.Path(__file__).resolve().parent
root=pathlib.Path(sys.argv[1]).resolve();lock=pathlib.Path(sys.argv[2]);digest=sys.argv[3];archives=pathlib.Path(sys.argv[4])
root.mkdir();pack=UniversalPack(lock,digest,archives,root/'pack')
base=SafePiano(pack.archives['practical'])
gait=load(HERE/'gait.json');score=load(HERE/'score.json');performance=load(HERE/'performance.json')
def pcm(p):
    with wave.open(str(p),'rb') as w:
        assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(2,2,SR)
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32)
def verify(p,seconds):
    r=load(p/'mix-receipt.json');a=pcm(p/'master.wav');stems=[pcm(p/('stem-'+s+'.wav')) for s in r['stems']]
    assert len(a)==frames(seconds)*2 and np.array_equal(a,np.sum(stems,axis=0)) and 0<np.max(abs(a))<32768
    assert all(np.max(abs(s))>0 for s in stems)
    return r,a
def same(a,b):
    # Float addition order can differ; allow only 1 LSB per stereo sample.
    diff=int(np.max(abs(a-b)));assert diff<=1;return diff
build_acoustic(pack,gait,root/'locomotion');r,a=verify(root/'locomotion',gait['duration'])
g=load(root/'locomotion'/'global-actions.json');steps=g['actions'];children=[e for e in g['events'] if e['rule']]
assert len(steps)==18 and len(children)==9
assert all(b['phase']!=a['phase'] for a,b in zip(steps,steps[1:]))
intervals=[b['atFrame']-a['atFrame'] for a,b in zip(steps,steps[1:])]
assert min(intervals)>=frames(.45) and max(intervals)>frames(2) and len(set(intervals))>=8
parents={e['id']:e for e in steps}
for e in children:
    p=parents[e['parent']];assert p['phase']=='right' and frames(.045)<=e['atFrame']-p['atFrame']<=frames(.105)
    assert abs(e['intensity']-(.08+.84*p['intensity']))<=.091
    assert np.allclose(np.array(e['position'])-e['actorPosition'],[.22,.04])
    assert abs(e['pan']-e['position'][0]/max(1,np.linalg.norm(e['position'])))<=1e-6
# Pause has neither new dependent events nor residual signal after finite tails.
assert not any(frames(6.5)<e['atFrame']<frames(8) for e in children)
assert not np.any(a[2*frames(6.5):2*frames(8)])
assert np.any(a[2*frames(5.9):2*frames(6.3)])
build_piano(base,score,performance,root/'music');m,b=verify(root/'music',score['duration'])
sp=load(root/'music'/'global-score.json');real=load(root/'music'/'realized-notes.json')
assert len(sp['notes'])==len(score['notes'])==len(real)>32
assert any(n['pedalOffFrame']>n['keyOffFrame'] for n in sp['notes'])
assert {n['layer'] for n in real}=={1,2} or {n['layer'] for n in real}=={1,2,3}
assert all(abs(n['root']-next(q['midi'] for q in sp['notes'] if q['id']==n['id']))<=2 for n in real)
assert any(x['atFrame']<y['atFrame']<x['endFrame'] for x in m['operations'] for y in m['operations'] if x['stem']!=y['stem'])
assert np.any(b[2*frames(39):2*frames(41)])
with tempfile.TemporaryDirectory() as tmp:
    tmp=pathlib.Path(tmp)
    build_acoustic(pack,gait,tmp/'same');assert sha(tmp/'same'/'master.wav')==sha(root/'locomotion'/'master.wav')
    build_acoustic(pack,gait,tmp/'partition',2.7);_,c=verify(tmp/'partition',gait['duration'])
    assert load(tmp/'partition'/'global-actions.json')==g
    gaitdiff=same(a,c)
    changed=copy.deepcopy(gait);actor=changed['actors'][0]
    # Stretch moving segments uniformly, retain pause/trajectory coverage by changing overall duration.
    changed['duration']=16.8
    for p in actor['trajectory']:p[0]*=1.2
    for p in actor['actions']:p['at']*=1.2
    cg=action_graph(changed)
    assert [x['id'] for x in cg['actions']]==[x['id'] for x in steps]
    assert all(abs(y['atFrame']-1.2*x['atFrame'])<=1 for x,y in zip(steps,cg['actions']))
    assert [e['parent'] for e in cg['events'] if e['rule']]==[e['parent'] for e in children]
    build_acoustic(pack,changed,tmp/'changed',4)
    cr,ca=verify(tmp/'changed',changed['duration'])
    rendered=load(tmp/'changed'/'global-actions.json')
    assert rendered['actions']==cg['actions']
    assert all(any(np.abs(ca[2*e['atFrame']:2*(e['atFrame']+frames(.13))])>0) for e in rendered['events'])
    assert not np.any(ca[2*frames(7.8):2*frames(9.5)])

    two=copy.deepcopy(gait);other=copy.deepcopy(two['actors'][0]);other['id']='other'
    for p in other['trajectory']:p[1]+=3
    for p in other['actions']:p['at']+=.22
    two['actors'].append(other);build_acoustic(pack,two,tmp/'two',4)
    tg=load(tmp/'two'/'global-actions.json')
    assert [e for e in tg['events'] if e['actor']=='traveller']==g['events']
    assert len(tg['events'])==2*len(g['events'])
    assert all(e['parent'].startswith(e['actor']+'/') for e in tg['events'])
    # Repartition score while retaining global pedal/off frames and real sample identity.
    build_piano(base,score,performance,tmp/'music-repeat');assert sha(tmp/'music-repeat'/'master.wav')==sha(root/'music'/'master.wav')
    build_piano(base,score,performance,tmp/'music-partition',3.7);_,c=verify(tmp/'music-partition',score['duration'])
    assert load(tmp/'music-partition'/'global-score.json')==sp
    assert load(tmp/'music-partition'/'realized-notes.json')==real
    musicdiff=same(b,c)
    # Force attenuation by overlapping copies of a real piano recipe. Not an audition.
    stress=tmp/'stress';stress.mkdir();(stress/'operations').mkdir()
    plan=load(root/'music'/'plan.json');chosen=max(m['operations'],key=lambda x:x['rawPeak'])
    op=next(o for o in plan['operations'] if o['id']==chosen['id'])
    original=root/'music'/'operations'/op['id'];recipe=load(original/'manifest.json')['jobs'][0]['recipe']
    count=max(2,int(np.ceil(1.1/(chosen['rawPeak']*2))))
    assert count<=64
    ops=[]
    for i in range(count):
        id='stress-'+str(i);shutil.copytree(original,stress/'operations'/id);ops.append(dict(id=id,stem='a' if i%2==0 else 'b',atFrame=0,gain=2))
    length=frames(recipe['duration']);invoke(stress,length,ops);sr,sa=verify(stress,length/SR)
    assert 0<sr['scale']<1 and sr['rawPeak']>.88
    # Basic fail-closed input rejection.
    bad=copy.deepcopy(gait);bad['actors'][0]['actions'][1]['at']=bad['actors'][0]['actions'][0]['at']
    try:action_graph(bad)
    except ValueError:pass
    else:raise AssertionError('Duplicate action time accepted')
    bad=copy.deepcopy(score);bad['pedal'].append([0,1])
    try:score_plan(bad,performance)
    except ValueError:pass
    else:raise AssertionError('Invalid global pedal accepted')
    # Portable executable recipe replay from copied tools and assets, without original checkout.
    portable=root/'portable';portable.mkdir();(portable/'tools').mkdir();(portable/'archives').mkdir()
    for name in ('sound-forge-causal','sound-forge-composable','sound-forge-reusable','audio-forge'):
        (portable/'tools'/name).mkdir()
    for folder,names in [('sound-forge-causal',['global_author.py','gait.json','score.json','performance.json']),('sound-forge-composable',['source_pack.py','mix.mjs','source-lock.json']),('sound-forge-reusable',['author.py']),('audio-forge',['programmable.mjs','sample-library.mjs'])]:
        for n in names:shutil.copyfile(HERE.parent/folder/n,portable/'tools'/folder/n)
    for n in ('practical.zip','coin-baseline.zip'):shutil.copyfile(archives/n,portable/'archives'/n)
    shutil.copyfile(lock,portable/'source-lock.json');(portable/'lock.sha256').write_text(digest+'\n')
    # Replay actual whole scene using packaged executable and original archives, network namespace inherited.
    ptool=portable/'tools'/'sound-forge-causal';pr=tmp/'portable-render';pp=tmp/'portable-pack'
    subprocess.run([sys.executable,str(ptool/'global_author.py'),str(portable/'source-lock.json'),digest,str(portable/'archives'),str(pp),str(ptool/'gait.json'),'-',str(pr)],check=True,cwd=tmp)
    assert sha(pr/'master.wav')==sha(root/'locomotion'/'master.wav')
    # Also reconstruct music through portable CLI, not copied rendered output.
    pm=tmp/'portable-music';pp2=tmp/'portable-pack2'
    subprocess.run([sys.executable,str(ptool/'global_author.py'),str(portable/'source-lock.json'),digest,str(portable/'archives'),str(pp2),str(ptool/'score.json'),str(ptool/'performance.json'),str(pm)],check=True,cwd=tmp)
    assert sha(pm/'master.wav')==sha(root/'music'/'master.wav')
    (portable/'REPLAY.txt').write_text('Python 3.13, NumPy 2.3.5, SciPy 1.17.0, Node 22, SoX 14.4.2 with Ogg support. Use tools/sound-forge-causal/global_author.py LOCK LOCK_SHA ARCHIVES NEW_PACK SCORE_OR_GAIT PERFORMANCE_OR_DASH NEW_OUTPUT. Lock SHA must come from trusted review; bundled checksum is transport metadata.\\n')
    put(portable/'inventory.json',{str(p.relative_to(portable)):sha(p) for p in sorted(portable.rglob('*')) if p.is_file()})
for source,target in [(root/'locomotion'/'master.wav','review-traveller.wav'),(root/'music'/'master.wav','review-road-home.wav')]:shutil.copyfile(source,root/target)
result=dict(locomotion=dict(actions=len(steps),reactions=len(children),uniqueCoinTakes=len({e['take'] for e in children}),duration=gait['duration'],partitionMaxLsb=gaitdiff,sha256=sha(root/'locomotion'/'master.wav')),music=dict(notes=len(real),duration=score['duration'],operations=len(m['operations']),pedalExtended=sum(n['pedalOffFrame']>n['keyOffFrame'] for n in sp['notes']),finiteDecayEndedEarly=sum(n['finiteDecayEndedEarly'] for n in real),partitionMaxLsb=musicdiff,sha256=sha(root/'music'/'master.wav')),attenuation=dict(scale=sr['scale'],rawPeak=sr['rawPeak'],peak=sr['masterPeak']),portableReplay=True,artisticApproval=False)
put(root/'qualification.json',result);print(json.dumps(result,indent=2))
