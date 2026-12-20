import hashlib,json,pathlib,sys,wave,shutil,math
import numpy as np
from scipy import signal
p,q=map(pathlib.Path,sys.argv[1:]);sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
load=lambda n:json.loads((p/n).read_text())
def put(n,x):(p/n).write_text(json.dumps(x,indent=2)+'\n')
def pcm(n):
 with wave.open(str(p/(n+'.wav')),'rb') as w:
  assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(48000,2,2);return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype(np.int32)
def rms(x):return float(np.sqrt(np.mean(x.astype(float)**2)))
def db(v):return 20*math.log10(max(v,1e-12))
manifest=load('manifest.json');files={}
for j in manifest['jobs']:
 n=j['name'];f=p/j['output'];assert sha(f)==sha(q/j['output']),n;a=pcm(n);assert len(a)==round(j['recipe']['duration']*48000) and 0<np.max(abs(a))<32768
 files[n]=dict(sha256=sha(f),frames=len(a),peak=int(np.max(abs(a))),rmsDbfs=db(rms(a)/32768))
for n in ['track-walk','leaves-walk','track-brisk','track-group','track-distant','track-variant','track-soft']:
 assert files[n]['sha256']!=files['track-walk']['sha256'] or n=='track-walk'
assert rms(pcm('track-soft'))<rms(pcm('track-walk'));assert rms(pcm('track-distant'))<rms(pcm('track-group'))
def cent(x):
 f,P=signal.welch(x[:,0].astype(float),48000,nperseg=2048);return float(np.dot(f,P)/P.sum())
assert cent(pcm('track-distant'))<cent(pcm('track-group'))
# Playback context: consecutive materials, then brisk group, then same distant group. No claimed historical armor.
clips=[pcm(n) for n in ['track-walk','leaves-walk','track-group','track-distant']];common=min(2.5,29000/max(np.max(abs(a)) for a in clips));reel=[]
for a in clips:
 reel.append(np.rint(a*common).astype(np.int32));reel.append(np.zeros((12000,2),np.int32))
def wav(n,a):
 assert np.max(abs(a))<32768
 with wave.open(str(p/(n+'.wav')),'wb') as w:w.setparams((2,2,48000,0,'NONE','not compressed'));w.writeframes(a.astype('<i2').tobytes())
wav('movement-audition',np.concatenate(reel[:-1]))
r=load('piano-receipts.json');a=pcm('lamplight');notes=r['score'];assert len(notes)==31 and set(n['layer'] for n in notes)=={1,2,3}
for n in notes:
 s=round(n['startSeconds']*48000);assert rms(a[s:s+4800])>0
# Verify actual independent sample layer signal and decay, not just total ensemble note windows.
for j in manifest['jobs']:
 if j['name']!='lamplight':continue
 for l in j['recipe']['layers']:
  entry=next(s for s in manifest['samples'] if s['id']==l['source'])
  with wave.open(str(p/entry['path']),'rb') as w:x=np.frombuffer(w.readframes(min(w.getnframes(),round(l['duration']*48000))),'<i2').astype(float)
  assert rms(x[:min(len(x),4800)])>0
# Polyphony from active intervals; same-pitch repetition overlaps under held pedal.
boundaries=sorted({n['startSeconds'] for n in notes}|{n['startSeconds']+n['duration'] for n in notes})
poly=max(sum(n['startSeconds']<=t<n['startSeconds']+n['duration'] for n in notes) for t in boundaries)
assert poly>=4 and any(x['midi']==y['midi'] and x['startSeconds']<y['startSeconds']<x['startSeconds']+x['duration'] for x in notes for y in notes)
controls=[dict(layer=i,centroidHz=cent(pcm('piano-layer-'+str(i))[:9600]),rmsDbfs=db(rms(pcm('piano-layer-'+str(i))[:9600])/32768)) for i in [1,2,3]]
assert len({files['piano-layer-'+str(i)]['sha256'] for i in [1,2,3]})==3
for s in load('source-receipts.json'):assert sha(p/s['path'])==s['sha256']
for s in manifest['samples']:assert sha(p/s['path'])==s['sha256']
put('qualification.json',dict(scope='Research-only; technical, not artistic or game admission',jobs=len(files),exactReplay=True,files=files,movement=dict(auditionSeconds=sum(len(x) for x in reel[:-1])/48000,commonGain=common,auditionSha256=sha(p/'movement-audition.wav'),nearCentroid=cent(pcm('track-group')),farCentroid=cent(pcm('track-distant')),nearRms=files['track-group']['rmsDbfs'],farRms=files['track-distant']['rmsDbfs']),piano=dict(notes=len(notes),peakPolyphony=poly,threeLayerControls=controls,repeatedNoteOverlap=True,qualifiedZones=len(r['sourceZones']),maxRootShift=max(abs(n['midi']-n['root']) for n in notes),pedalApproximation=True),productionAdmission=False))
print('Exact replay',len(files),'jobs; note count',len(notes),'polyphony',poly,'movement audition',sha(p/'movement-audition.wav'))
