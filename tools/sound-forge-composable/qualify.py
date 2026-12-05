"""Offline repeat, semantic exclusion, mixed banks, overlap and exact stem sum."""
import copy,json,pathlib,sys,tempfile,wave,hashlib,subprocess
import numpy as np
from source_pack import UniversalPack
from timeline import compose
from author import load,put,sha,require,SR
root=pathlib.Path(sys.argv[1]);lock=pathlib.Path(sys.argv[2]);locksha=sys.argv[3];archives=pathlib.Path(sys.argv[4])
root.mkdir();pack=UniversalPack(lock,locksha,archives,root/'pack')
fixtures=pathlib.Path(__file__).parent
report=load(pack.root/'bank-report.json')
cutbanks=[b for b in report['banks'] if b['mode']=='cuts']
assert len(cutbanks)==1 and len(cutbanks[0]['cuts'])==6
assert cutbanks[0]['ingest']['fullScaleSamples']==0 and cutbanks[0]['ingest']['peak']<.98
assert all(c['admitted']==(c['classification']=='ringing-candidate') for c in cutbanks[0]['cuts'])
eligible=cutbanks[0]['eligible']
assert 0<eligible<6,'No usable semantic contrast; bank limitation must be investigated'
def pcm(p):
    with wave.open(str(p),'rb') as w:
        assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(2,2,SR)
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32)
def verify(dest,request):
    receipt=load(dest/'mix-receipt.json');master=pcm(dest/'master.wav')
    stems=[pcm(dest/('stem-'+s+'.wav')) for s in receipt['stems']]
    assert len(master)==round(request['duration']*SR)*2 and np.array_equal(master,np.sum(stems,axis=0)) and 0<np.max(abs(master))<32768
    assert all(np.max(abs(s))>0 for s in stems)
    return receipt,sha(dest/'master.wav')
results={}
for name in ['corrected','scene']:
    req=load(fixtures/(name+'.json'));dest=root/name;compose(pack,req,dest);r,d=verify(dest,req)
    for op in r['operations']:
        events=load(dest/'operations'/op['id']/'receipts.json')['events']
        assert all(e['semantic']['role']==e['event']['semantic']['role'] for e in events)
        assert all(e['take'] in pack.catalog for e in events)
    if name=='scene':
        assert sum(o['layers'] for o in r['operations'])>32 and len(r['stems'])==2 and req['duration']>=30
        assert any(a['atFrame']<b['atFrame']<a['endFrame'] and a['stem']!=b['stem'] for a in r['operations'] for b in r['operations'])
        # Prove actual simultaneous signal, including a boundary crossed by another operation.
        a,b=[pcm(dest/('stem-'+s+'.wav')) for s in r['stems']]
        assert np.count_nonzero((a!=0)&(b!=0))>SR*.05
        # Operation 0 tail extends past next operation's absolute onset; nonzero PCM there.
        starts=sorted(o['atFrame'] for o in r['operations'] if o['stem']=='footsteps')
        assert np.count_nonzero(a[2*starts[1]:2*(starts[1]+SR)])>0
    with tempfile.TemporaryDirectory() as tmp:
        if name=='scene':
            # Render the first operation alone. Its reflection survives past its dry contact end.
            first=copy.deepcopy(req);first['operations']=first['operations'][:1]
            isolated=pathlib.Path(tmp)/'isolated';compose(pack,first,isolated)
            iso=pcm(isolated/'master.wav')
            event=first['operations'][0]['request']['events'][-1]
            end=round((event['at']+event['duration'])*SR)
            delay=round(first['operations'][0]['request']['context']['reflectionDelay']*SR)
            assert np.count_nonzero(iso[2*end:2*(end+delay)])>0
            assert not np.any(iso[2*(end+delay+2):])
            # In an independently authored single recipe, sources from two banks are selectable.
            mixed=copy.deepcopy(first);one=mixed['operations'][0]['request']
            other=copy.deepcopy(req['operations'][-1]['request'])
            one['sources']+=other['sources'];one['events']+=other['events'][:2]
            md=pathlib.Path(tmp)/'mixed';compose(pack,mixed,md)
            mr=load(md/'operations'/first['operations'][0]['id']/'receipts.json')['events']
            assert {e['semantic']['role'] for e in mr}=={'footfall','coin-jingle'}
        repeat=pathlib.Path(tmp)/'repeat';compose(pack,req,repeat)
        assert verify(repeat,req)[1]==d
        assert all(sha(dest/('stem-'+s+'.wav'))==sha(repeat/('stem-'+s+'.wav')) for s in r['stems'])
    results[name]=dict(sha256=d,frames=r['frames'],layers=sum(o['layers'] for o in r['operations']),operations=len(r['operations']),stems=r['stems'],scale=r['scale'],peak=r['masterPeak'])
with tempfile.TemporaryDirectory() as tmp:
    tmp=pathlib.Path(tmp)
    for i,change in enumerate(['role','confidence','overrun','tail','duplicate']):
        bad=copy.deepcopy(load(fixtures/'corrected.json'));op=bad['operations'][0]
        if change=='role':op['request']['events'][0]['semantic']['role']='dull-contact'
        elif change=='confidence':op['request']['events'][0]['semantic']['minConfidence']=.99
        elif change=='overrun':op['at']=2
        elif change=='tail':op['request']['events'][-1]['at']=2.8
        else:bad['operations'].append(copy.deepcopy(op))
        p=tmp/str(i)
        try:compose(pack,bad,p)
        except (ValueError,subprocess.CalledProcessError):assert not p.exists()
        else:raise AssertionError('Accepted invalid '+change)
    # Externally anchored lock cannot be silently replaced.
    try:UniversalPack(lock,'0'*64,archives,tmp/'bad-lock')
    except ValueError:assert not (tmp/'bad-lock').exists()
    else:raise AssertionError('Accepted altered external lock')
    # Derived hash checked again when it is selected.
    e=next(iter(pack.catalog.values()));p=pack.sample_file(e);original=p.read_bytes()
    try:
        p.write_bytes(original[:-1]+bytes([original[-1]^1]))
        try:pack.sample_file(e)
        except ValueError:pass
        else:raise AssertionError('Accepted altered derivative')
    finally:p.write_bytes(original)
# Rebuild source pack independently from pinned originals and compare derived output, including excluded cuts.
with tempfile.TemporaryDirectory() as tmp:
    repeat=UniversalPack(lock,locksha,archives,pathlib.Path(tmp)/'pack')
    assert sha(pack.root/'bank-report.json')==sha(repeat.root/'bank-report.json')
    assert {p.name:sha(p) for p in (pack.root/'derived').glob('*.wav')}=={p.name:sha(p) for p in (repeat.root/'derived').glob('*.wav')}
# Deliver only the two review masters as separately named files; source evidence and stems remain in package.
import shutil
shutil.copyfile(root/'corrected'/'master.wav',root/'review-coins.wav')
shutil.copyfile(root/'scene'/'master.wav',root/'review-market-passage.wav')
results['semantic']=dict(eligible=eligible,total=6,limited=eligible<2,perceptualApproval=False)
results['rejected']=7;put(root/'qualification.json',results);print(json.dumps(results,indent=2))
