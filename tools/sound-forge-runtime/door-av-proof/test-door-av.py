import json,pathlib,wave
import numpy as np
from playwright.sync_api import sync_playwright
P=pathlib.Path(__file__).resolve().parent
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page(viewport={'width':800,'height':640});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.evaluate('globalThis.captureEnabled=true');page.set_content((P/'Doorway-demo.html').read_text());page.wait_for_function('window.ready===true');
 for id,mode in [('start','first'),('replay','replay'),('fresh','fresh')]:
  page.click('#'+id);page.wait_for_function('!document.querySelector("#fresh").disabled',timeout=15000);print(mode,page.locator('#status').inner_text(),flush=True);assert 'Ошибка' not in page.locator('#status').inner_text()
 result=page.evaluate('window.proof()');result['browser']=browser.version;result['errors']=errors;browser.close()
assert not errors,errors
assert [len(r['starts']) for r in result['runs']]==[1,0,1]
assert result['runs'][0]['events'][0]['key']==result['runs'][1]['events'][0]['key']!=result['runs'][2]['events'][0]['key']
assert result['counts']['played']==2 and result['counts']['duplicate']==1
chunks=result.pop('capture');assert chunks
frames=[f for c in chunks for f in c['frames']];print('timestamp deltas',np.unique(np.diff(frames),return_counts=True),flush=True);result['captureTimestamps']=frames
first=frames[0];pcm=np.concatenate([np.asarray(c['pcm'],dtype=np.float32).reshape(-1,2) for c in chunks]);assert len(pcm)==len(frames)*2048;assert np.isfinite(pcm).all() and np.max(abs(pcm))<1
with wave.open(str(P/'gesture-opening.wav'),'rb') as f:src=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float32)/32768
ref=src/np.sqrt(2);n=len(src);checks=[]
original_pcm=pcm.copy()
for s in result['starts']:
 est=round(s['audioStart']*48000)-first;best=(float('inf'),None)
 from scipy.signal import correlate
 # Find the complete known waveform in the recorded stream, independent of callback timestamps.
 corr=correlate(pcm[:,0],ref,mode='valid',method='fft');k0=int(np.argmax(corr));est=k0
 for k in range(max(0,est-4),est+5):
  if k+n>len(pcm):continue
  err=float(np.max(np.abs(pcm[k:k+n:32,0]-ref[::32])))
  if err<best[0]:best=(err,k)
 k=best[1];assert k is not None;err=float(np.max(np.abs(pcm[k:k+n]-ref[:,None])));assert err<2/32768,err
 checks.append({'captureOffsetFrames':k,'sourceFrames':n,'maxAbsErrorFromCenteredSource':err,'peak':float(np.max(abs(pcm[k:k+n]))),'rms':float(np.sqrt(np.mean(pcm[k:k+n]**2)))})
 pcm[k:k+n]=0
checks.sort(key=lambda x:x['captureOffsetFrames'])
for s,q in zip(result['starts'],checks):q['receiptAudioSec']=s['audioStart']
np.savez_compressed(P/'diagnostic-pcm.npz',pcm=original_pcm,callback_frames=frames)
outside=float(np.max(abs(pcm)));assert outside<2/32768,outside
result['pcmQA']={'capturedFrames':len(pcm),'firstFrame':first,'diagnosticBlocks':len(frames), 'diagnosticTimestampDeltas':{str(k):int(v) for k,v in zip(*np.unique(np.diff(frames),return_counts=True))},'nonfinite':0,'clipping':0,'sourceMatches':checks,'outsideExpectedSourcesPeak':outside,'note':'actual ScriptProcessor diagnostic tap; callback timestamps are not a continuous sample clock. Centered equal-power pan; complete source waveform checked; no physical speaker claim'}
(P/'events.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n');print(json.dumps(result['pcmQA'],indent=2));print('PASS',result['counts'])
