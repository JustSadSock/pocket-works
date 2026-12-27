"""One recorded movement family and one bounded piano etude. Existing Manifest v2 renderer."""
import hashlib,json,pathlib,subprocess,sys,urllib.parse,wave,math,random
import numpy as np
from scipy import signal
OUT=pathlib.Path(sys.argv[1]);OUT.mkdir(parents=True,exist_ok=False);(OUT/'originals').mkdir();(OUT/'derived').mkdir()
SR=48000
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def blob(p):
 b=p.read_bytes();return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def put(n,x):(OUT/n).write_text(json.dumps(x,indent=2)+'\n')
def get(url,p):
 subprocess.run(['curl','--fail','--location','--retry','2','--connect-timeout','12','--max-time','60','--user-agent','PocketWorksSoundForge/0.1',url,'-o',str(p)],check=True)
 return p
def raw(p,rate=1):
 b=subprocess.check_output(['sox','-R',str(p),'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r',str(SR),'-','speed',str(rate),'rate',str(SR)])
 x=np.frombuffer(b,'<f4').astype(np.float64);assert len(x)>0 and np.isfinite(x).all();return x
def wav(p,x):
 assert np.isfinite(x).all() and np.max(np.abs(x))<1
 with wave.open(str(p),'wb') as w:w.setparams((1,2,SR,0,'NONE','not compressed'));w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
def rms(x):return float(np.sqrt(np.mean(x*x)))
def db(x):return 20*math.log10(max(x,1e-12))
def metric(x):
 f,P=signal.welch(x,SR,nperseg=min(len(x),2048));return dict(rmsDbfs=db(rms(x)),peakDbfs=db(float(np.max(abs(x)))),centroidHz=float(np.dot(f,P)/P.sum()))
sources=[];samples=[];jobs=[];steps={};pianos={}
# PDSounds field recordings, archived Ogg transfers of the author's original MP3s.
fields=[('track','Forest_track.ogg','1/10','32e8d58001bf636d9d1f062edb97aed6debdc8b5',848744,22.177959,'Walking slowly on wet stony forest track','1257375562'),('leaves','Forest_track_3.ogg','0/00','fab67983927a2fe1eefb41c63d5c56ed918703c1',224001,5.7469387755102,'Walking on wet leaves on forest track','1179128582')]
for material,name,folder,checksum,size,seconds,conditions,revision in fields:
 title=name.replace('_',' ').removesuffix('.ogg')
 url='https://commons.wikimedia.org/w/index.php?title=File:'+name+'&oldid='+revision
 download='https://upload.wikimedia.org/wikipedia/commons/'+folder+'/'+name
 p=get(download,OUT/'originals'/name)
 assert p.stat().st_size==size and hashlib.sha1(p.read_bytes()).hexdigest()==checksum,(name,'archive identity')
 x=raw(p);assert abs(len(x)/SR-seconds)<.1
 # Segment separated recorded contacts by local 10ms RMS envelope and peak prominence.
 # Keep the approach and entire contact body; no replacement noise or modal sound.
 env=np.sqrt(np.mean(x[:len(x)//480*480].reshape(-1,480)**2,axis=1));peaks,_=signal.find_peaks(env,distance=40,prominence=max(np.percentile(env,85)*.12,1e-5))
 candidates=[]
 for k in peaks:
  st=int(k*480-.09*SR);end=st+round(.38*SR)
  if st<0 or end>len(x):continue
  a=x[st:end];peak=float(np.max(abs(a)));score=rms(a)
  if peak>1e-4 and score>1e-5:candidates.append((score,st,end))
 assert len(candidates)>=4,(material,len(candidates))
 # Select 4 non-overlapping takes distributed through the recording, reject extreme outliers.
 candidates.sort();mid=candidates[len(candidates)//4: max(len(candidates)//4+4,3*len(candidates)//4)]
 chosen=sorted(mid if len(mid)>=4 else candidates,key=lambda z:z[1]);indices=np.linspace(0,len(chosen)-1,4).round().astype(int);chosen=[chosen[i] for i in indices];assert len({z[1] for z in chosen})==4
 info=dict(id='field-'+material,title=title,creator='tball74',license='public-domain',sourceUrl=url,downloadUrl=download,path=str(p.relative_to(OUT)),sha256=sha(p),archiveSHA1=checksum,archiveBytes=size,conditions=conditions,scope='Author public-domain dedication recorded by Commons/PDSounds. Archived Ogg transcode of original MP3; not original lossless capture. Date 2007-12-14; Commons transfer 2013-01-19. No independent chain-of-title certification.',seconds=len(x)/SR)
 sources.append(info);steps[material]=[]
 for i,(_,st,end) in enumerate(chosen):
  a=x[st:end].copy();a*=np.minimum(1,np.minimum(np.arange(len(a))/240,(len(a)-1-np.arange(len(a)))/960));a*=.28/max(abs(a));id=material+'-'+str(i);dst=OUT/'derived'/(id+'.wav');wav(dst,a)
  entry=dict(id=id,path=str(dst.relative_to(OUT)),sha256=sha(dst),creator=info['creator'],license=info['license'],sourceUrl=url,rightsEvidence='Author PD dedication; Commons archive SHA1 and exact decoded sample interval',title=title+' contact '+str(i),provenance=info['id'],tags=['footstep',material],redistribution=True)
  samples.append(entry);steps[material].append(dict(id=id,startFrame=st,endFrame=end,source=info['id'],normalizationPeak=.28,metric=metric(a),sha256=entry['sha256']))
def movement(material,intensity,count,interval,actors,seed,far=False):
 assert material in steps and .15<=intensity<=1 and 1<=count<=12 and 1<=actors<=3 and count*actors<=32 and .26<=interval<=1
 rng=random.Random(seed);layers=[];events=[];duration=0
 for actor in range(actors):
  last=-1
  for i in range(count):
   take=rng.choice([j for j in range(4) if j!=last]);last=take
   at=round(.04+actor*.09+i*interval+rng.uniform(0,.022),6);length=round(.26+.12*intensity,6);gain=round((.42+.58*intensity)*(1 if actors==1 else .58)*(1 if not far else .43)*rng.uniform(.88,1.08),6)
   layers.append(dict(id='step-'+str(actor)+'-'+str(i),type='sample',source=steps[material][take]['id'],at=at,duration=length,gain=gain,pan=[-.35,.27,.03][actor] if actors>1 else .05,filter=[75,2400 if far else 9500],envelope=[[0,0],[.005,1],[round(length*.70,6),1],[length,0]]))
   events.append(dict(actor=actor,index=i,take=take,at=at,gain=gain,length=length));duration=max(duration,at+length+.06)
 return dict(version=1,intent='Documentary footfalls '+material+'; authored group, not recorded regiment',duration=round(duration,6),seed=seed,peak=.82,layers=layers),events
configs={'track-walk':('track',.58,6,.50,1,812,False),'leaves-walk':('leaves',.58,6,.50,1,812,False),'track-soft':('track',.25,6,.50,1,812,False),'track-brisk':('track',.92,8,.33,1,812,False),'track-group':('track',.65,7,.47,3,941,False),'track-distant':('track',.65,7,.47,3,941,True),'track-variant':('track',.65,7,.47,3,944,False)}
movementReceipts={}
for name,args in configs.items():
 q,e=movement(*args);jobs.append(dict(name=name,type='recipe',output=name+'.wav',recipe=q));movementReceipts[name]=dict(parameters=list(args),events=e)
put('movement-receipts.json',dict(sources=steps,scenes=movementReceipts))
# Three true velocity layers from one reviewed CC0 upright piano. Finite recorded decays, no sustain loops.
rev='28092772094b2d9f1148d84cea97f4545b8c687d';repo='https://raw.githubusercontent.com/sgossner/VSCO-2-CE/'+rev+'/'
# Root / file index / exact git blob per dynamic.
pins={
 49:('014',['30127aa63c8342a363b9a13b8052a3428d3bb046','2f341c6fca30ac8a6ae977cf97e93538f6c1e75b','8a860137884587939f37e8ee874081b0f535b155']),
 57:('018',['90745e10b1d8774db29a9817a218277102cd998b','c8da939be405e5f6dd7b13b99aedfef76d5c56aa','399fff7fadc9ca2c167e09dea39c2af0f8b2c386']),
 61:('020',['084b3f131592beecd311b309e6c5f42190653f4f','e6027651b23024f343a8eb7823f32b49742a35fe','ce3179aa6ec23de9ecd80dc5cffe2a2519ed916b']),
 65:('022',['a4238a2d033e560225a1b3d9d3fa1eef9c21ac50','521353ee671854c74478c330df9195d17261193c','28ddbc265f8666c5032994cbb89dca46ff8c89a0']),
 69:('024',['6350b1cf0a614fe0920ad212e807d4575fcf71bd','77f7bc50e751c377f8e3db7c88c14861395d1288','f223d77b03f9ea0874ccdf9fd5d75349e0d76391']),
 73:('026',['9a6cd6b879752f747e136ee001e7f1b78b40dc9c','946de9950a88c228d6f764e6789efb7d0147cffa','09d29d228fdd4b1761a82f31f303e31e846bc8b0']),
 77:('028',['c371f48ff5e5a675a0d91d0e7060e79322adfc2e','3a9f1381ca8a1a35ac4acdbf0d954e6aeb507dea','cf1c463a5bcd85150d3ffd737a8a544d0c70c5a8'])}
for name,git in [('LICENSE','670154e3538863b2d9891fd5483160fbdfc89164'),('Keys/Upright Piano/Info.txt','088d6fa7eaf935e2fce9ecd8b59aa08b3011e109'),('Keys/Upright Piano/MappingChart.txt','e59ab607be6408ba065ba80f34f315c62548f879'),('UprightPiano.sfz','21418f4149e61a098c21ce34d6fec0c4ef1838b0')]:
 p=get(repo+urllib.parse.quote(name),OUT/'originals'/pathlib.Path(name).name);assert blob(p)==git,name
assert b'CC0 1.0 Universal' in (OUT/'originals/LICENSE').read_bytes()
# Original 4-bar miniature "Lamplight", 100 BPM, C# minor. One bounded 11.8s polyphonic performance.
# (midi, beat, key duration beats, velocity). Pedal is an authored key-release approximation, not separately sampled resonance.
score=[(49,0,1.8,49),(61,0,.8,54),(68,.5,.43,61),(69,1,.4,66),(68,1.5,.45,60),(64,2,.83,57),(57,2,1.7,47),(61,3,.74,51),(57,4,1.6,55),(64,4,.7,68),(69,4.5,.42,74),(73,5,.42,84),(71,5.5,.43,77),(69,6,.75,71),(66,6,1.7,53),(68,7,.78,66),(61,8,1.55,77),(73,8,.38,113),(73,8.5,.38,119),(76,9,.42,118),(73,9.5,.45,102),(69,10,.85,89),(57,10,1.65,63),(68,11,.74,73),(49,12,3.4,55),(61,12,3.4,50),(64,12,3.1,56),(68,12,3.1,59),(69,12,.78,66),(68,13,.82,54),(61,14,1.2,42)]
pedal=[(0,1.9),(2,3.9),(4,5.9),(6,7.9),(8,9.9),(10,11.9),(12,15.7)]
beat=.6;duration=11.8;needed={}
for m,b,d,v in score:
 root=min(pins,key=lambda r:(abs(r-m),r));assert abs(root-m)<=2;layer=1 if v<=60 else 2 if v<=110 else 3;needed.setdefault((root,layer),set()).add(m)
# Admit all three layers at every used root (actual layer controls tested separately).
for root,(idx,blobs) in pins.items():
 for layer,git in enumerate(blobs,1):
  name=f'Player_dyn{layer}_rr1_{idx}.wav';p=get(repo+urllib.parse.quote('Keys/Upright Piano/'+name),OUT/'originals'/name);assert blob(p)==git,(root,layer)
  x=raw(p);env=np.sqrt(np.mean(x[:len(x)//480*480].reshape(-1,480)**2,axis=1));active=np.flatnonzero(env>max(env)*.035);assert len(active)>0
  offset=max(0,int(active[0]*480-240));x=x[offset:];expected=440*2**((root-69)/12);seg=x[round(.10*SR):round(.6*SR)];lags=np.arange(math.floor(SR/(expected*2**(.6/12))),math.ceil(SR/(expected*2**(-.6/12)))+1);cc=np.array([np.dot(seg[:-k],seg[k:])/max(np.linalg.norm(seg[:-k])*np.linalg.norm(seg[k:]),1e-20) for k in lags]);i=int(np.argmax(cc));lag=float(lags[i])
  if 0<i<len(cc)-1:
   aa,bb,cc1=cc[i-1:i+2];den=aa-2*bb+cc1
   if abs(den)>1e-12:lag+=float(np.clip(.5*(aa-cc1)/den,-.5,.5))
  measured=69+12*math.log2(SR/lag/440);assert abs(measured-root)<=.75 and cc[i]>.7,(root,layer,measured,float(cc[i]))
  attack=x[:round(.22*SR)];tail=x[round(1.5*SR):round(2.0*SR)];assert len(tail)>0
  rec=dict(id=f'piano-{root}-{layer}',path=str(p.relative_to(OUT)),sha256=sha(p),gitBlob=git,creator='Simon Dalzell (Ivy Audio); Versilian Studios',license='CC0-1.0',revision=rev,sourceUrl='https://github.com/sgossner/VSCO-2-CE/blob/'+rev+'/Keys/Upright%20Piano/'+name,root=root,layer=layer,measuredMidi=measured,correlation=float(cc[i]),offsetFrames=offset,attack=metric(attack),tail=metric(tail),naturalDecayDb=db(rms(tail)/rms(attack)),duration=len(x)/SR)
  sources.append(rec);pianos[(root,layer)]=(p,x,rec)
# Derive finite pitch-adjusted PCM using the existing offline sample layer; no new synthesis engine.
derived={}
def piano_sample(m,root,layer):
 key=(m,root,layer)
 if key in derived:return derived[key]
 p,x,rec=pianos[(root,layer)];rate=2**((m-rec['measuredMidi'])/12);a=raw(p,rate)[round(rec['offsetFrames']/rate):];a=a[:min(len(a),SR*12)];attack=rms(a[:round(.22*SR)]);peak=float(max(abs(a)));g=min(.20/peak,.05/max(attack,1e-9));a=a*g;id=f'key-{m}-{root}-{layer}';dst=OUT/'derived'/(id+'.wav');wav(dst,a)
 entry=dict(id=id,path=str(dst.relative_to(OUT)),sha256=sha(dst),creator=rec['creator'],license=rec['license'],sourceUrl=rec['sourceUrl'],rightsEvidence='Exact original source Git blob, CC0 license and mapping/author receipt archived; pitch shift and common attack calibration documented',title=f'Upright piano {m} layer {layer}',provenance=rec['id'],tags=['piano',str(layer)],redistribution=True);samples.append(entry);derived[key]=(id,dict(source=rec['id'],rate=rate,calibrationGain=g,duration=len(a)/SR,metric=metric(a[:round(.22*SR)]),sha256=entry['sha256']));return derived[key]
layers=[];notes=[]
for i,(m,b,d,v) in enumerate(score):
 root=min(pins,key=lambda r:(abs(r-m),r));layer=1 if v<=60 else 2 if v<=110 else 3;id,rec=piano_sample(m,root,layer);keyoff=b+d;release=max([keyoff]+[up for down,up in pedal if down<=keyoff<up]);at=round(b*beat,6);hold=(release-b)*beat;length=round(min(hold+.6,rec['duration'],duration-at),6);cut=round(min(hold,max(.001,length-.05)),6);g=round(.35+1.05*(v/127)**1.6,6)
 layers.append(dict(id='note-'+str(i),type='sample',source=id,at=at,duration=length,gain=g,pan=round(np.clip((m-63)/45,-.35,.35).item(),6),envelope=[[0,0],[.001,1],[cut,1],[length,0]]));notes.append(dict(midi=m,startBeat=b,keyDuration=d,velocity=v,layer=layer,root=root,source=id,startSeconds=at,keyOffSeconds=keyoff*beat,releaseSeconds=release*beat,duration=length,gain=g))
assert len(layers)<=32
jobs.append(dict(name='lamplight',type='recipe',output='lamplight.wav',recipe=dict(version=1,intent='Original upright piano etude Lamplight, C sharp minor; recorded finite notes, polyphonic overlaps, modeled pedal release',duration=duration,seed=20261129,peak=.82,layers=layers)))
# Controlled layer and release tests, not extra owner auditions.
for layer in [1,2,3]:
 id,rec=piano_sample(69,69,layer);length=2.2
 jobs.append(dict(name=f'piano-layer-{layer}',type='recipe',output=f'piano-layer-{layer}.wav',recipe=dict(version=1,intent='Same A4 recorded layer control',duration=length,seed=33,peak=.82,layers=[dict(id='note',type='sample',source=id,duration=length,gain=1,envelope=[[0,0],[.001,1],[2.1,1],[length,0]])])))
put('piano-receipts.json',dict(title='Lamplight',tempo=100,key='C# minor',score=notes,pedalBeatIntervals=pedal,sourceZones=[r for _,_,r in pianos.values()],derived=[dict(midi=k[0],root=k[1],layer=k[2],**v[1]) for k,v in derived.items()],scope='Mono sample layer with per-note spatial pan. Three real recorded velocity layers; no real RR, sympathetic resonance or recorded key-off/pedal samples; pedal holds finite decays and applies modeled release. No claim of exact piano physics.'))
put('source-receipts.json',sources);put('manifest.json',dict(version=2,samples=samples,jobs=jobs))
print('Prepared',len(sources),'recordings',len(samples),'qualified sample entries',len(jobs),'jobs',flush=True)
