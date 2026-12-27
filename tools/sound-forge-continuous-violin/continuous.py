"""Bounded phrase-level harmonic/residual resynthesis. No note-source playback or global portamento."""
import hashlib,json,pathlib,subprocess,sys,wave,shutil
import numpy as np
from scipy import signal,ndimage
base,approved,out=map(pathlib.Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
SR=48000; F=6*SR; hop=480; H=32; times=np.arange(F//hop+1)*hop/SR
sha=lambda b:hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_text())
def put(n,x):(out/n).write_text(json.dumps(x,indent=2)+'\n')
def verify(p,n):
 m=load(p/'archive-sha256.json');assert len(m)==n
 assert {str(f.relative_to(p)) for f in p.rglob('*') if f.is_file()}==set(m)|{'archive-sha256.json'}
 for k,h in m.items():assert sha((p/k).read_bytes())==h,k
 return m
orig=verify(base,68);accepted=verify(approved,21)
assert accepted['violin-AB.wav']=='32f280cb97315136229540d63f6531af02a5c4015752a40a0d653490799ba45a'
plan=load(base/'full-performance-plan.json');t=next(x for x in plan['tracks'] if x['id']=='violin');phrase=t['phrases'][0];assert (phrase['start'],phrase['end'])==(.75,6.75)
notes=[n for n in t['notes'] if n.get('phraseId')==phrase['id']];assert len(notes)==9 and sum(n['connected'] for n in notes)==8
subprocess.run(['node',str(pathlib.Path(__file__).with_name('opening-baseline.mjs')),str(base),str(approved),str(out)],check=True)
choices=load(out/'baseline-choices.json');A=np.frombuffer((out/'baseline.raw').read_bytes(),'<i2').reshape(-1,2).astype(np.int32);(out/'baseline.raw').unlink()
assert len(A)==F and sha(A.astype('<i2').tobytes())=='2db8ef1460d04b8005c70e2d44723c8ab5095333cdd8cea56de55acc759f94d9'
ids=list(dict.fromkeys(c['sourceIds'][0] for c in choices));assert len(ids)==3 and all(c['sourceOffsetFrames']==9600 for c in choices[1:]);receipt=load(approved/'source-receipts.json');zones={z['id']:z for z in load(approved/'excerpt-recipe.json')['zones']};rights=load(base/'upstream-rights-receipt.json');lic=(base/'VSCO-LICENSE.txt').read_bytes();assert sha(lic)==rights['licenseSha256'] and sha(lic)==accepted['VSCO-LICENSE.txt'];assert hashlib.sha1(b'blob '+str(len(lic)).encode()+b'\0'+lic).hexdigest()==rights['licenseBlob']
root=out/'sources';root.mkdir(exist_ok=True);(out/'VSCO-LICENSE.txt').write_bytes(lic)
def rms(a):return float(np.sqrt(np.mean(np.asarray(a,dtype=float)**2)))
def db(a):return float(20*np.log10(max(a,1e-12)))
def smooth(x,ms):return ndimage.gaussian_filter1d(x,ms/10,axis=0,mode='nearest')
def f0(x,expected):
 # Local normalized autocorrelation around the physically expected period; parabolic lag refinement.
 lmin=int(SR/(expected*2**(.85/12)));lmax=int(np.ceil(SR/(expected*2**(-.85/12))))
 cor=[]
 for k in range(lmin,lmax+1):
  a,b=x[:-k],x[k:];cor.append(float(np.dot(a,b)/(np.sqrt(np.dot(a,a)*np.dot(b,b))+1e-20)))
 i=int(np.argmax(cor));lag=lmin+i
 if 0<i<len(cor)-1:
  a,b,c=cor[i-1:i+2];den=a-2*b+c
  if abs(den)>1e-10:lag+=float(np.clip(.5*(a-c)/den,-.5,.5))
 return SR/lag,cor[i]
# Analyze continuously advancing positions of actual recorded sustains; never reset at a new note.
profiles={};source_report={};source_pcm={};source_times=.35+times
for id in ids:
 z=zones[id];r=next(r for r in receipt if r['id']==id);src=approved/r['file'];b=src.read_bytes();assert sha(b)==r['sha256']==z['sourceSha256'];assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==r['gitBlob'];assert r['license']=='CC0-1.0';shutil.copyfile(src,root/src.name)
 raw=subprocess.check_output(['sox','-R','-v','.8',str(src),'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r','48000','-','trim','0','12']);x=np.frombuffer(raw,'<f4').astype(float)[z['offsetFrames']:];expected=440*2**((z['measuredMidi']-69)/12);assert len(x)>round(source_times[-1]*SR)+2000
 source_pcm[id]=x;freqs=[];corr=[];amps=[];phase=[];res=[];env=[];high=[];N=1200;u=np.arange(-N//2,N//2)/SR;win=np.hanning(N);harm=np.arange(1,H+1);gain=min(.6/z['peak'],.18/z['rms'])
 for st in source_times:
  k=round(st*SR);f,c=f0(x[k-1200:k+1200],expected);freqs.append(f);corr.append(c);y=x[k-N//2:k+N//2];osc=np.exp(2j*np.pi*f*harm[:,None]*u);coef=2*np.sum(y[None,:]*win[None,:]*osc.conj(),axis=1)/win.sum();recon=np.real(np.sum(coef[:,None]*osc,axis=0));err=y-recon
  amps.append(np.abs(coef)*gain);phase.append(np.angle(coef)-harm*np.angle(coef[0]));env.append(rms(y)*gain);res.append(rms(err)*gain);high.append(rms(signal.sosfilt(signal.butter(2,[2500,10000],fs=SR,btype='bandpass',output='sos'),err))*gain)
 freqs=np.asarray(freqs);amp=smooth(np.asarray(amps),12);ph=np.asarray(phase);reliability=np.asarray(amps)**2
 # Fixed measured relative phase at each partial from the complete reference take; one phase convention for the phrase.
 phmean=np.angle(np.sum(reliability*np.exp(1j*ph),axis=0));cents=1200*np.log2(freqs/np.median(freqs));profiles[id]={'amp':amp,'phase':phmean,'vibrato':smooth(cents,12),'noise':smooth(np.asarray(high),20),'f0':freqs,'env':np.asarray(env),'corr':np.asarray(corr)}
 source_report[id]={'receipt':r,'trackedF0Median':float(np.median(freqs)),'pitchCentsP05P95':np.percentile(cents,[5,95]).tolist(),'minAutocorrelation':min(corr),'recordedRmsRangeDb':list(map(db,np.percentile(env,[5,95]))),'residualRmsMedian':float(np.median(res)),'analysisRangeSeconds':[float(source_times[0]),float(source_times[-1])], 'meanHarmonicPhase':phmean.tolist()}
# Preserve note grid and phrase contour; pressure and spectral control evolve continuously across boundaries.
starts=np.array([round((n['start']-.75)*SR) for n in notes]);ends=np.array([round((n['start']+n['duration']-.75)*SR) for n in notes]);assert starts[0]==0 and ends[-1]==F and np.array_equal(starts[1:],ends[:-1]);sample=np.arange(F);index=np.searchsorted(starts,sample,side='right')-1;frameIndex=np.searchsorted(starts,np.minimum(np.arange(len(times))*hop,F-1),side='right')-1
midi=np.array([n['midi'] for n in notes]);freq=440*2**((midi[index]-69)/12)
pressure=np.empty(len(times));amp=np.empty((len(times),H));noise=np.empty(len(times));ref=profiles[ids[0]];targetids=[]
for j,ni in enumerate(frameIndex):
 n=notes[ni];u=np.clip((j*hop-starts[ni])/(ends[ni]-starts[ni]),0,1);c=n['curve'];p=np.interp(u,[x['at'] for x in c],[x['value'] for x in c]);p*=np.interp(j*hop/F,[x['at'] for x in phrase['curve']],[x['value'] for x in phrase['curve']]);pressure[j]=p
 id=choices[ni]['sourceIds'][0];targetids.append(id);a=profiles[id]['amp'][j];n0=profiles[id]['noise'][j];norm=np.sqrt(.5*np.dot(a,a)+n0*n0);assert norm>1e-9; amp[j]=a/norm;noise[j]=n0/norm
# One evolving control trajectory; smooth parameters (not a crossfade of two triggered note waveforms).
amp=smooth(amp,20);noise=smooth(noise,20);norm=np.sqrt(.5*np.sum(amp*amp,axis=1)+noise*noise);bow=smooth(ref['env'],45);amp=amp/norm[:,None]*bow[:,None];noise=noise/norm*bow;pressure=smooth(pressure,20);vib=ref['vibrato'];vib=np.interp(sample,np.arange(len(times))*hop,vib)
# No pitch slide: f0 changes at score sample, and the integrated phase is never restarted.
inst_freq=freq*2**(vib/1200);theta=np.cumsum(2*np.pi*inst_freq/SR);phases=ref['phase'];y=np.zeros(F)
for k in range(H):
 a=np.interp(sample,np.arange(len(times))*hop,amp[:,k]);y+=a*np.cos((k+1)*theta+phases[k])
# Continuous measured-band residual, seeded and never reset on note events. Not a physical bow solver.
rng=np.random.default_rng(20261129);noise_signal=signal.sosfilt(signal.butter(2,[2500,10000],fs=SR,btype='bandpass',output='sos'),rng.standard_normal(F));noise_signal/=rms(noise_signal);y+=noise_signal*np.interp(sample,np.arange(len(times))*hop,noise)
y*=np.interp(sample,np.arange(len(times))*hop,pressure);# one phrase attack and release only
edge=np.minimum(1,np.minimum(sample/(.018*SR),(F-1-sample)/(.08*SR)));y*=edge
pan=np.array([np.sqrt((1-t['pan'])/2),np.sqrt((1+t['pan'])/2)])*t['gain'];B=np.rint(y[:,None]*pan[None,:]*32767).astype(np.int32);assert np.max(abs(B))<32768 and rms(B)>0
# Compare same dry ensemble and exactly same other stems. Match violin RMS only; retain original-gain alternative.
def pcm(p):
 with wave.open(str(p),'rb') as w:
  assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(SR,2,2);w.setpos(36000);return np.frombuffer(w.readframes(F),'<i2').reshape(-1,2).astype(np.int32)
other=np.zeros_like(A);otherHashes={}
for track in plan['tracks']:
 if track['id']=='violin':continue
 name='dry-'+track['id']+'.wav';other+=pcm(base/name);otherHashes[name]=orig[name]
assert sha((A+other).astype('<i2').tobytes())=='850a483726e2734724a42ea5f2580b8c30101890ad22798b3f95526c62e8f7e5'
trim=rms(A)/rms(B);BM=np.rint(B*trim).astype(np.int32);C=A+other;D=BM+other
files={}
def wav(n,a):
 assert np.max(np.abs(a))<32768,n
 p=out/(n+'.wav');a=a.astype('<i2');
 with wave.open(str(p),'wb') as w:w.setparams((2,2,SR,0,'NONE','not compressed'));w.writeframes(a.tobytes())
 files[n]={'sha256':sha(p.read_bytes()),'pcmSha256':sha(a.tobytes()),'frames':len(a),'rmsDbfs':db(rms(a)/32768),'peakDbfs':db(np.max(abs(a.astype(np.int32)))/32768)}
for n,a in [('violin-A',A),('violin-B-fixed',B),('violin-B-matched',BM),('other-five',other),('ensemble-A',C),('ensemble-B-fixed',B+other),('ensemble-B-matched',D)]:wav(n,a)
gain=min(4,27850/max(np.max(abs(C)),np.max(abs(D))));clips=[]
for a in [C,D]:
 e=np.minimum(1,np.minimum(sample/240,(F-1-sample)/240));clips.append(np.rint(a*gain*e[:,None]).astype(np.int32))
wav('opening-AB',np.concatenate([clips[0],np.zeros((SR,2),np.int32),clips[1]]))
# Quantitative boundary diagnostics, not proxy for naturalness. A has two concurrent pitched cursors at each join.
def stats(a,k):
 x=a[:,0].astype(float)/32768;n=round(.04*SR);p=x[k-n:k];q=x[k:k+n];return {'rmsBeforeDb':db(rms(p)),'rmsAfterDb':db(rms(q)),'rmsDeltaDb':db(rms(q))-db(rms(p)),'sampleStep':float(abs(x[k]-x[k-1])),'centroidBeforeHz':centroid(p),'centroidAfterHz':centroid(q),'spectralFlux':flux(p,q)}
def spec(x):
 v=np.abs(np.fft.rfft(x*np.hanning(len(x))))**2;return v/max(np.sum(v),1e-12)
def centroid(x):return float(np.dot(spec(x),np.fft.rfftfreq(len(x),1/SR)))
def flux(a,b):return float(np.sum(abs(spec(a)-spec(b))))
def snapshot(c,cursor):
 z=zones[c['sourceIds'][0]];rate=2**((c['midi']-z['measuredMidi'])/12);pos=(c['sourceOffsetFrames']+cursor)*rate;loop=z['loop']
 while pos>=loop['end']:pos=loop['start']+loop['fade']+pos-loop['end']
 x=source_pcm[z['id']];k=round(pos);half=600;lo=max(0,k-half);hi=min(len(x),k+half);a=x[lo:hi];u=(np.arange(lo,hi)-pos)/SR;expected=440*2**((z['measuredMidi']-69)/12);f,corr=f0(a,expected);coef=np.sum(a*np.hanning(len(a))*np.exp(-2j*np.pi*f*u));return {'nominalCursorFrame':float(pos),'sourceF0Hz':float(f),'transposedF0Hz':float(f*rate),'localRms':rms(a),'fundamentalPhaseRadians':float(np.angle(coef)),'correlation':corr,'scope':'Nominal source cursor, before pressure/crossfade; phase of different pitches not directly comparable'}
boundaries=[]
for i,k in enumerate(starts[1:],1):
 boundaries.append({'at':float(k/SR+.75),'from':int(midi[i-1]),'to':int(midi[i]),'A':stats(A,k),'B':stats(BM,k),'AIncomingOffsetMs':choices[i]['sourceOffsetFrames']/SR*1000,'AOverlapMs':choices[i]['bowedBridge']['frames']/SR*1000,'AOldSource':choices[i-1]['sourceIds'][0],'ANewSource':choices[i]['sourceIds'][0],'AOutgoingCursor':snapshot(choices[i-1],choices[i-1]['frames']),'AIncomingCursor':snapshot(choices[i],0),'BPhaseIncrementError':float(abs((theta[k]-theta[k-1])-2*np.pi*inst_freq[k]/SR)),'BVibratoChangeCents':float(vib[k]-vib[k-1])})
checks=[]
for i,(s,e) in enumerate(zip(starts,ends)):
 expected=440*2**((midi[i]-69)/12);k=(s+e)//2;est,c=f0(BM[k-1200:k+1200,0].astype(float),expected);error=1200*np.log2(est/expected);assert abs(error)<50 and c>.75,(i,error,c);assert rms(BM[s:e])>0
 checks.append({'midi':int(midi[i]),'onsetFrame':int(s),'frames':int(e-s),'centerMeasuredCentsError':float(error),'centerCorrelation':c,'rmsDbfs':db(rms(BM[s:e])/32768)})
assert all(q['BPhaseIncrementError']<1e-9 for q in boundaries)
energy={}
for name,a in [('A',A),('B',BM)]:
 f,P=signal.welch(a[:,0].astype(float)/32768,SR,nperseg=4096);energy[name]={'powerCentroidHz':float(np.dot(f,P)/P.sum()),'energyAbove4kFraction':float(P[f>4000].sum()/P.sum())}
put('recipe.json',{'method':'one phase accumulator, measured harmonic amplitudes over global phrase time, single continuous measured vibrato curve and band-limited residual excitation','sourceIds':ids,'notes':notes,'phrase':phrase,'sourceTimeOffset':.35,'analysisHopMs':10,'harmonics':H,'controlSmoothingMs':20,'bowEnvelope':'reference take RMS, 45ms smoothing; normalized spectral shapes, shared phrase pressure','seed':20261129,'scoreSha256':orig['original-score.json'],'gain':t['gain'],'pan':t['pan'],'noPortamento':True,'phraseAttackSeconds':.018,'phraseReleaseSeconds':.08,'modelLimits':'Harmonic/residual approximation, not real bowed interval recordings or physical string/bridge solver. Spectral controls interpolated; residual contains model error.'})
put('report.json',{'scope':'Opening phrase only, 9 notes, 8 joins; no full master or artistic verdict','sourceArtifacts':[15284181853,15287585936,15308437304],'rejectedMasterOpeningPcmSha256':files['ensemble-A']['pcmSha256'],'sourceReport':source_report,'boundaries':boundaries,'noteChecks':checks,'spectralEnergy':energy,'otherFiveOriginalHashes':otherHashes,'files':files,'violinMatchGain':trim,'commonListeningGain':gain,'comparisonSeconds':13,'pitchSwitchesAtExactScoreFrames':True,'noteSourceRestarts':0,'continuousPhaseAndNoise':True,'model':'Recorded harmonic/residual resynthesis; not true legato recordings, no demonstrated realism','productionAdmission':False})
for name in ['original-score.json','full-performance-plan.json']:shutil.copyfile(base/name,out/name)
shutil.copyfile(approved/'source-receipts.json',out/'accepted-source-receipts.json')
for name in ['continuous.py','opening-baseline.mjs']:shutil.copyfile(pathlib.Path(__file__).with_name(name),out/name) if pathlib.Path(__file__).with_name(name).resolve()!=(out/name).resolve() else None
put('archive-sha256.json',{str(p.relative_to(out)):sha(p.read_bytes()) for p in sorted(out.rglob('*')) if p.is_file() and p.name!='archive-sha256.json'})
print('A/B 13s',files['opening-AB'],'trim',trim,'fixed B/A dB',db(rms(B)/rms(A)))
