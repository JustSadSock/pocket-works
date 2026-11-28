"""Verify CLI determinism, construct one matched contextual comparison, preserve originals."""
import json,pathlib,sys,wave,hashlib,shutil
import numpy as np
p,q=map(pathlib.Path,sys.argv[1:]);m=json.loads((p/'manifest.json').read_text());SR=48000
def read(f):
 with wave.open(str(f),'rb') as w:
  assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(SR,2,2)
  return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype(np.float64)/32768
def write(f,a):
 assert np.max(np.abs(a))<1
 with wave.open(str(f),'wb') as w:w.setparams((2,2,SR,0,'NONE','not compressed'));w.writeframes(np.rint(a*32767).astype('<i2').tobytes())
def db(x):return float(20*np.log10(max(x,1e-12)))
def rms(x):return float(np.sqrt(np.mean(x*x)))
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
report={};pairs=[];rain=read(p/'rain.wav')
for job in m['jobs']:
 name=job['name'];f=p/job['output'];assert f.read_bytes()==(q/job['output']).read_bytes()
 a=read(f);assert len(a)==round(job['recipe']['duration']*SR) and np.any(a) and np.max(abs(a))<.999
 report[name]=dict(sha256=sha(f),frames=len(a),rmsDbfs=db(rms(a)),peakDbfs=db(np.max(abs(a))))
# Same padded comparison interval, match to the stronger member so the very quiet
# generic Selection cannot mask both alternatives. Preserve raw WAV; cap only
# the whole montage at a common gain. These are listening trims, not admission.
# Keep base and historical absolute gains in separately archived WAVs.
slot=round(.75*SR);bed=rain[:slot].copy();assert len(bed)==slot
# Set ambience relative to median event energy, not an admission threshold.
events=[read(p/(d+'.wav')) for d in ['field-select','field-order','council-folio','council-seal']]
bedGain=min(1,np.median([rms(a) for a in events])*.45/max(rms(bed),1e-12));bed*=bedGain
for d in ['field-select','field-order','council-folio','council-seal']:
 a,b=[read(p/(n+'.wav')) for n in ['baseline-'+d,d]]
 def pad(x):return np.pad(x,((0,slot-len(x)),(0,0)))
 a,b=pad(a),pad(b);target=max(rms(a),rms(b));ga,gb=target/rms(a),target/rms(b)
 # 4 consecutive repeats with actual event spacing; distinguishability remains human.
 comparison=[]
 for k,x,g in [('baseline',a,ga),('historical',b,gb)]:
  mix=x*g+bed;comparison.append(mix);write(p/(d+'-'+k+'-context.wav'),mix)
 pairs.extend(comparison)
 report[d]['comparison']={'baselineGain':ga,'historicalGain':gb,'matchedEventRmsDbfs':db(target),'bedGain':float(bedGain),'eventToBedDb':db(target/max(rms(bed),1e-12))}
 # Four repeat interactions at 160ms spacing, same gain and source; no auto-normalize.
 a=read(p/(d+'.wav'));offset=round(.16*SR);mix=np.zeros((len(a)+offset*3,2))
 for i in range(4):mix[i*offset:i*offset+len(a)]+=a
 report[d]['rapidFourPeakDbfs']=db(np.max(abs(mix)));assert np.max(abs(mix))<1
assert all(report[d+'-control']['frames']>report[d]['frames'] for d in ['field-select','field-order','council-folio','council-seal'])
montage=np.concatenate(pairs);gain=min(4,.85/np.max(abs(montage)));write(p/'historical-ui-comparison.wav',montage*gain)
(p/'qualification.json').write_text(json.dumps(dict(scope='Technical CLI/context checks only, no human comfort/material/identity verdict',deterministic=True,events=report,comparisonGain=float(gain),comparisonOrder=['field-select A/B','field-order A/B','council-folio A/B','council-seal A/B'],comparisonSlotSeconds=.75),indent=2)+'\n')
