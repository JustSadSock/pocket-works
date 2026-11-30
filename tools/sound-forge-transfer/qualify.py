"""Native isolated render, transfer, stem and portable replay qualification."""
import copy,pathlib,shutil,subprocess,sys,tempfile,wave,zipfile
import numpy as np
from transfer import *
from pitch_admission import selftest
selftest()
root=pathlib.Path(sys.argv[1]).resolve();raw=pathlib.Path(sys.argv[2]).resolve();archives=pathlib.Path(sys.argv[3]).resolve()
lockfile=HERE/'source-lock.json';lock=load(lockfile);bl=HERE.parent/'sound-forge-composable'/'source-lock.json'
# Confirm exact previously accepted review package; do not rerender either accepted master.
review=archives/'accepted-review.zip';require(sha(review)=='88e4b01897289ace89b9b0338f8ed0495590c1090879268f3f78ed28663f510a','Accepted review ZIP mismatch')
with zipfile.ZipFile(review) as z:
    for name,digest in [('review-traveller.wav','0aa738da05f5ce66e8f8e8004228322da20a4236568fa2b93c3a2d1a807ac87e'),('review-road-home.wav','c609739f16997d2952a658137940ebe92c7848983c1277d29958a124346eba0d')]:
        require(hashlib.sha256(z.read(name)).hexdigest()==digest,'Accepted WAV changed')
base,gesture,guitar=render_all(lock,raw,bl,sha(bl),archives,root)
def pcm(p):
    with wave.open(str(p),'rb') as w:
        assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(2,2,SR)
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32)
def verify(p,seconds):
    r=load(p/'mix-receipt.json');a=pcm(p/'master.wav');stems=[pcm(p/('stem-'+s+'.wav')) for s in r['stems']]
    assert len(a)==frames(seconds)*2 and np.array_equal(a,np.sum(stems,axis=0)) and 0<np.max(abs(a))<32768
    assert len(stems)==2 and all(np.max(abs(s))>0 for s in stems)
    return r,a,stems
door=load(HERE/'door.json');score=load(HERE/'score.json');performance=load(HERE/'performance.json');assignment=load(HERE/'assignment.json')
d,a,ds=verify(root/'door',door['duration']);m,b,ms=verify(root/'ensemble',score['duration'])
g=load(root/'door'/'global-actions.json');assert len(g['actions'])==2 and len(g['events'])==3
child=next(e for e in g['events'] if e['rule']);parent=next(e for e in g['actions'] if e['id']==child['parent'])
assert frames(2.05)<=child['atFrame']-parent['atFrame']<=frames(2.35) and child['take']=='gesture-opening'
assert {e['take'] for e in g['events']}=={'gesture-knocker','gesture-opening','gesture-closing'}
assert all(e['attachment']['duration']>1 for e in g['events'])
assert all(z['ingest']['fullScaleSamples']==0 and z['ingest']['peak']<.98 for z in gesture.report)
close=next(e for e in g['events'] if e['take']=='gesture-closing')
assert close['rule'] is None and close['atFrame']>child['atFrame']+frames(child['attachment']['duration'])
for e in g['events']:
    length=frames(e['attachment']['duration']);start=e['atFrame'];assert np.any(a[2*start:2*(start+length)])
    assert np.any(a[2*(start+int(length*.7)):2*(start+length)])
p=load(root/'ensemble'/'global-score.json');r=load(root/'ensemble'/'realized-notes.json')
assert len(p['notes'])==len(r)==len(score['notes'])==107
assert len(guitar.audit)==51 and len(guitar.original)>0
resolved=load(root/'ensemble'/'assignment.json');changes=load(root/'ensemble'/'assignment-changes.json')
assert all(n['source'] in guitar.original for n in r if n['instrument']=='guitar')
assert all(c['previous']['layer']==c['replacement']['layer'] for c in changes)
assert all(n['root']==next(x['midi'] for x in p['notes'] if x['id']==n['id']) for n in r if n['instrument']=='guitar')
assert {n['assignment']['layer'] for n in r if n['instrument']=='guitar'}=={1,2,3}
assert any(n['pedalOffFrame']>n['keyOffFrame'] for n in p['notes'] if n['voice']=='piano')
assert all(n['pedalOffFrame']==n['keyOffFrame'] for n in p['notes'] if n['voice']=='guitar')
gn=[n for n in p['notes'] if n['voice']=='guitar']
assert any(a['midi']==b['midi'] and a['id']!=b['id'] for a in gn for b in gn)
assert any(a['atFrame']<=b['atFrame']<a['keyOffFrame'] and a['id']!=b['id'] and resolved[a['id']]['string']!=resolved[b['id']]['string'] for a in gn for b in gn)
assert np.count_nonzero((ms[0]!=0)&(ms[1]!=0))>SR
# Actual recorded layers/takes, not gain variants; measure decay and brightness.
for z in guitar.original.values():assert z['ingest']['fullScaleSamples']==0
metrics=[]
for k in sorted({(z['midi'],z['string']) for z in guitar.original.values()}):
    zones=[z for z in guitar.audit if (z['midi'],z['string'])==k]
    assert len({z['sha256'] for z in zones})==3
    metrics.append(dict(midi=k[0],string=k[1],decayDb=[z.get('decayDb') for z in zones],admitted=[z['performerEligible'] for z in zones]))
with tempfile.TemporaryDirectory() as tmp:
    tmp=pathlib.Path(tmp);build_acoustic(gesture,door,tmp/'door',2.7)
    assert load(tmp/'door'/'global-actions.json')==g and np.max(abs(pcm(tmp/'door'/'master.wav')-a))<=1
    ensemble(SafePiano(base.archives['practical']),guitar,score,performance,assignment,tmp/'music',3.5)
    assert load(tmp/'music'/'global-score.json')==p and load(tmp/'music'/'realized-notes.json')==r and np.max(abs(pcm(tmp/'music'/'master.wav')-b))<=1
    # Portable executable subset plus exact source bytes and dependency archives.
    portable=root/'portable';(portable/'tools').mkdir(parents=True);(portable/'archives').mkdir()
    for folder,names in [('sound-forge-transfer',['transfer.py','pitch_admission.py','door.json','score.json','performance.json','assignment.json','source-lock.json']),('sound-forge-causal',['global_author.py']),('sound-forge-composable',['source_pack.py','mix.mjs','source-lock.json']),('sound-forge-reusable',['author.py']),('audio-forge',['programmable.mjs','sample-library.mjs'])]:
        (portable/'tools'/folder).mkdir()
        for n in names:shutil.copyfile(HERE.parent/folder/n,portable/'tools'/folder/n)
    for n in ('practical.zip','coin-baseline.zip'):shutil.copyfile(archives/n,portable/'archives'/n)
    shutil.copytree(raw,portable/'raw')
    tool=portable/'tools'/'sound-forge-transfer';baseLock=portable/'tools'/'sound-forge-composable'/'source-lock.json'
    subprocess.run([sys.executable,str(tool/'transfer.py'),'render',str(tool/'source-lock.json'),sha(lockfile),str(portable/'raw'),str(baseLock),str(portable/'archives'),str(tmp/'replay')],cwd=tmp,check=True)
    for name in ('door','ensemble'):
        assert sha(tmp/'replay'/name/'master.wav')==sha(root/name/'master.wav')
    (portable/'REPLAY.txt').write_text('Python 3.13, NumPy 2.3.5, SciPy 1.17.0, Node22, SoX14.4.2. transfer.py render LOCK LOCK_SHA RAW BASE_LOCK ARCHIVES NEW_OUTPUT; independently verify both lock files from reviewed revision.\n')
    put(portable/'inventory.json',{str(p.relative_to(portable)):sha(p) for p in sorted(portable.rglob('*')) if p.is_file()})
shutil.copyfile(root/'door'/'master.wav',root/'review-doorway.wav');shutil.copyfile(root/'ensemble'/'master.wav',root/'review-light-falls.wav')
result=dict(door=dict(actions=len(g['actions']),events=len(g['events']),seconds=door['duration'],sha256=sha(root/'door'/'master.wav')),ensemble=dict(notes=len(r),guitarNotes=len(gn),seconds=score['duration'],zones=len(guitar.original),auditedZones=len(guitar.audit),rejectedZones=[z['id'] for z in guitar.audit if not z['performerEligible']],assignmentChanges=changes,operations=len(m['operations']),sha256=sha(root/'ensemble'/'master.wav')),guitarMetrics=metrics,portableReplay=True,acceptedMastersVerified=True,artisticApproval=False)
put(root/'qualification.json',result);print(__import__('json').dumps(result,indent=2))
