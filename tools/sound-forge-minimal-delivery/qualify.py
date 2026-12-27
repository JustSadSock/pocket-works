import pathlib,hashlib,sys,json,wave,numpy as np
p,q=map(pathlib.Path,sys.argv[1:]);sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
def load(f):return json.loads(f.read_text())
def pcm(f):
 with wave.open(str(f),'rb') as w:
  assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(48000,2,2)
  return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype(float)/32768
def rms(a):return np.sqrt(np.mean(a*a))
def db(a):return float(20*np.log10(max(a,1e-12)))
def wav(f,a):
 assert np.max(abs(a))<1
 with wave.open(str(f),'wb') as w:w.setparams((2,2,48000,0,'NONE','not compressed'));w.writeframes(np.rint(a*32767).astype('<i2').tobytes())
contract=load(p/'semantic-contract.json');result={};bed=pcm(p/'frozen/rain.wav')[:48000]*.18;reel=[]
for d in contract['resources']:
 f=p/d['url'];a=pcm(f);assert np.any(a) and np.max(abs(a))<1
 if d['id'] in ['refusal','operation-result']:
  assert sha(f)==sha(q/f.name)
  pad=np.pad(a*d['gain'],((0,48000-len(a)),(0,0)))
  mix=pad+bed;assert np.max(abs(mix))<1
  # Exact independent components. No universal audibility threshold.
  result[d['id']]={'sha256':sha(f),'frames':len(a),'rmsDbfs':db(rms(a)),'peakDbfs':db(np.max(abs(a))),'appliedGain':d['gain'],'contextEventRmsDbfs':db(rms(pad)),'contextBedRmsDbfs':db(rms(bed)),'eventToBedDb':db(rms(pad)/rms(bed)),'contextPeakDbfs':db(np.max(abs(mix)))}
  reel.append(mix)
# New cues only, same rain bed and common listening gain. Frozen prior comparison untouched.
a=np.concatenate(reel);g=min(4,.85/np.max(abs(a)));wav(p/'new-events-context.wav',a*g)
(p/'new-events-qualification.json').write_text(json.dumps(dict(events=result,listeningGain=float(g),order=['refusal','operation-result'],scope='PCM, exact CLI replay and separate event/bed energy; no perceptual or long-session claim'),indent=2)+'\n')
