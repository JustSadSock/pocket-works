"""Read-only lead diagnosis, no rendering or instrument identity inference."""
import json,pathlib,sys,wave,hashlib,numpy as np
p,out=map(pathlib.Path,sys.argv[1:]);ledger=json.loads((p/'archive-sha256.json').read_text());assert len(ledger)==68
for n,h in ledger.items():assert hashlib.sha256((p/n).read_bytes()).hexdigest()==h,n
r=json.loads((p/'performance-report.json').read_text());zones={z['id']:z for z in json.loads((p/'dependencies/metrics.json').read_text())['zones']}
rms=lambda a:float(np.sqrt(np.mean(a*a)));db=lambda a:20*np.log10(max(a,1e-12));result={}
for k in ['violin','flute','trumpet']:
 with wave.open(str(p/('dry-'+k+'.wav')),'rb') as w:a=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype(float)/32767
 notes=[]
 for n in r['choices'][k]:
  b=a[n['startFrame']:n['startFrame']+n['frames']];x=b[:min(len(b),9600)].mean(1);power=abs(np.fft.rfft(x*np.hanning(len(x))))**2;freq=np.fft.rfftfreq(len(x),1/48000)
  notes.append(dict(midi=n['midi'],start=n['startFrame']/48000,connected=n['connected'],reattack=bool(n['reattack']),sources=n['sourceIds'],shifts=[n['midi']-zones[i]['measuredMidi'] for i in n['sourceIds']],attackVsBodyDb=db(rms(b[:960])/max(rms(b[4800:min(9600,len(b))]),1e-12)),above4kFraction=float(power[freq>4000].sum()/power.sum()),boundaryStep=n['boundaryStep'],phrase=n['phrasing'],sourceOffsetFrames=n['sourceOffsetFrames']))
 result[k]={'notes':notes,'roots':sorted({zones[i]['expectedMidi'] for n in notes for i in n['sources']}),'layers':sorted({zones[i]['velocity'] for n in notes for i in n['sources']}),'attackMedianDb':float(np.median([n['attackVsBodyDb'] for n in notes])),'highFractionMedian':float(np.median([n['above4kFraction'] for n in notes])),'boundaryMax':max(n['boundaryStep'] for n in notes)}
out.write_text(json.dumps({'sourceArtifact':15284181853,'verifiedFiles':68,'identity':None,'scope':'Observational dry PCM and source receipts; no listening verdict or new render','candidates':result},indent=2)+'\n')
