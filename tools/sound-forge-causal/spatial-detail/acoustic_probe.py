"""OfflineAudioContext proof; qualified policies are imported unchanged from sibling files."""
import argparse, base64, hashlib, json, math, pathlib, wave, zipfile
import numpy as np
from playwright.sync_api import sync_playwright
import probe, reversible_probe
HERE=pathlib.Path(__file__).resolve().parent
ARCHIVE='be8b6b76c91de16fef5ebb229d27e491e28733e53706869f4cdc42db218678a3'
SOURCE='4a2010372131120cacf86e33a6aa729e96754b4214a30e9f8cf19a07b40ee7c5'
ORIGINAL='cbfd7b7504bc4e53d6e56ac8d933ba56f97cc28f15a46800c74c2d8eccb3fa89'
PINS={'probe.py':'5f635e8736b8be310ad2cbf325dfd380bb348d04','reversible_probe.py':'be8f3eb9e602295522effb02abd9f36eeab671d3'}
SR=48000; PRE=12000; OFFSET=96000; LENGTH=336000; EDGE=960

def sha(b): return hashlib.sha256(b).hexdigest()
def put(p,v): p.write_text(json.dumps(v,indent=2,sort_keys=True,allow_nan=False)+'\n')
def rms(x): return float(np.sqrt(np.mean(np.asarray(x,dtype=np.float64)**2)))
def quant(x):
    assert np.isfinite(x).all() and np.max(np.abs(x))<1
    return np.rint(x.astype(np.float64)*32767).astype('<i2')
def save(p,x):
    with wave.open(str(p),'wb') as w: w.setparams((2,2,SR,0,'NONE','not compressed')); w.writeframes(quant(x).tobytes())

def render(page,raw,weights,mode):
    result=page.evaluate('''async ({raw, weights, mode, sr, pre, offset, length, edge}) => {
      const bytes=Uint8Array.from(atob(raw), c=>c.charCodeAt(0));
      const pcm=new Int16Array(bytes.buffer), ctx=new OfflineAudioContext(2,pre+length,sr);
      const buf=ctx.createBuffer(1,pcm.length,sr); const channel=buf.getChannelData(0);
      for(let i=0;i<pcm.length;i++)channel[i]=pcm[i]/32768;
      const src=ctx.createBufferSource(); src.buffer=buf; src.loop=false;
      const master=ctx.createGain(); master.gain.setValueAtTime(0,0); master.gain.setValueAtTime(0,pre/sr);
      master.gain.linearRampToValueAtTime(1,(pre+edge)/sr);
      master.gain.setValueAtTime(1,(pre+length-edge)/sr); master.gain.linearRampToValueAtTime(0,(pre+length)/sr); master.connect(ctx.destination);
      function gainSchedule(node,k){const g=ctx.createGain();g.gain.setValueAtTime(weights[0][k]/5,0);
        g.gain.setValueAtTime(weights[0][k]/5,pre/sr);
        for(let i=1;i<weights.length;i++)g.gain.linearRampToValueAtTime(weights[i][k]/5,(pre+i*4800)/sr);
        g.connect(master);node.connect(g);}
      function pan(node,value){const p=ctx.createStereoPanner();p.pan.value=value;node.connect(p);return p;}
      function filter(node,type,f){const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=0.707;node.connect(b);return b;}
      if(mode==='reference'){pan(src,0).connect(master);}
      else if(mode==='identity'){gainSchedule(pan(src,0),0);gainSchedule(pan(src,0),1);}
      else {
        const simplified=pan(filter(src,'lowpass',1100),0); gainSchedule(simplified,0);
        const detail=ctx.createGain(); detail.gain.value=1;
        const direct=filter(filter(src,'highpass',80),'lowpass',8000);pan(direct,0.65).connect(detail);
        const reflection=ctx.createDelay(0.1);reflection.delayTime.value=0.022;direct.connect(reflection);
        const reflectionGain=ctx.createGain();reflectionGain.gain.value=0.22;pan(reflection,-0.55).connect(reflectionGain);reflectionGain.connect(detail);
        gainSchedule(detail,1);
      }
      let starts=0;src.start(0,(offset-pre)/sr);starts++;
      const audio=await ctx.startRendering(); const out=new Float32Array(length*2);
      for(let c=0;c<2;c++){const a=audio.getChannelData(c);for(let i=0;i<length;i++)out[i*2+c]=a[pre+i];}
      const data=new Uint8Array(out.buffer); let binary=''; for(let i=0;i<data.length;i+=32768)binary+=String.fromCharCode(...data.subarray(i,i+32768));
      return {pcm:btoa(binary),starts,loop:src.loop,sourceStartFrame:offset-pre,outputSourceFirstFrame:offset,outputSourceLastFrame:offset+length-1};
    }''',dict(raw=raw,weights=weights,mode=mode,sr=SR,pre=PRE,offset=OFFSET,length=LENGTH,edge=EDGE))
    out=np.frombuffer(base64.b64decode(result.pop('pcm')),dtype='<f4').reshape(-1,2)
    assert result['starts']==1 and not result['loop'] and result['outputSourceLastFrame']==OFFSET+LENGTH-1
    assert np.isfinite(out).all() and np.max(np.abs(out))<1
    return out,result

def main(archive,out,chromium):
    import io
    for name,pin in PINS.items():
        b=(HERE/name).read_bytes(); assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==pin
    assert sha(archive.read_bytes())==ARCHIVE
    with zipfile.ZipFile(archive) as z:
        source=z.read('inputs/rain.wav'); assert sha(source)==SOURCE
        assert sha(z.read('inputs/field/objects/'+ORIGINAL+'.ogg'))==ORIGINAL
        manifest=json.loads(z.read('environment/operations/op-4/manifest.json')); entry=manifest['samples'][0]
        assert entry['sha256']==SOURCE and entry['license']=='public-domain'
        assert z.read('environment/operations/op-4/derived/rain.wav')==source
    with wave.open(io.BytesIO(source),'rb') as w:
        assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(SR,1,2) and w.getnframes()>=OFFSET+LENGTH
        pcm=w.readframes(w.getnframes())
    raw=base64.b64encode(pcm).decode(); out.mkdir(parents=True,exist_ok=True)
    config=json.loads((HERE/'acoustic-scenario.json').read_text()); policies={'Baseline':probe.simulate(config),'Reversible':reversible_probe.simulate(config)}
    put(out/'transitions.json',policies); metrics={}; audio={}; control={}
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=chromium,args=['--no-sandbox']); page=browser.new_page(); version=browser.version
        ref,_=render(page,raw,[[5,0]],'reference')
        for name,trace in policies.items():
            rows=[t['groups'][0] for t in trace['ticks']]; weights=[r['weights'] for r in rows]
            assert len(weights)==70 and all(sum(w)==5 and w[2]==0 for w in weights)
            a,receipt=render(page,raw,weights,'spatial'); repeat,_=render(page,raw,weights,'spatial'); assert np.array_equal(a,repeat)
            identity,_=render(page,raw,weights,'identity'); error=np.max(np.abs(identity-ref)); qerr=np.abs(quant(identity).astype(np.int32)-quant(ref).astype(np.int32))
            assert error<=2e-7 and qerr.max()<=1
            control[name]=dict(maxFloatError=float(error),maxPcmLsb=int(qerr.max()),differentPcmSamples=int(np.count_nonzero(qerr)))
            # Analytic clock control: centered mono uses equal-power sqrt(0.5), same global edge envelope.
            x=np.frombuffer(pcm,dtype='<i2')[OFFSET:OFFSET+LENGTH].astype(np.float64)/32768
            env=np.minimum(np.minimum(np.arange(LENGTH)/EDGE,(LENGTH-np.arange(LENGTH))/EDGE),1)
            clock_error=float(np.max(np.abs(ref-x[:,None]*env[:,None]*math.sqrt(.5))))
            assert clock_error<2e-6, clock_error
            q=quant(a); assert not np.any(np.abs(q.astype(np.int32))>=32767)
            windows=[rms(a[i:i+2400]) for i in range(EDGE,LENGTH-EDGE-2400+1,2400)]
            assert min(windows)>1e-5 and len(a)==LENGTH
            # Measure jump at all event times and derivative relative to local distribution.
            event_metrics=[]
            for e in trace['events']:
                if e['kind'] not in ('start','reverse','finish'): continue
                t=e['tick']*4800; pre=a[t-2400:t]; post=a[t:t+2400]; loc=q[t-2400:t+2400].astype(np.int32)
                jump=int(np.max(np.abs(q[t].astype(np.int32)-q[t-1].astype(np.int32))))
                local=np.abs(np.diff(loc,axis=0)); p99=float(np.percentile(local,99))
                event_metrics.append(dict(event=e,pcmJumpLsb=jump,localDerivativeP99Lsb=p99,jumpOverP99=jump/max(p99,1),rmsBeforeDbfs=20*math.log10(rms(pre)),rmsAfterDbfs=20*math.log10(rms(post))))
            save(out/(name+'.wav'),a); audio[name]=a
            metrics[name]=dict(receipt=receipt,repeatFloatBitIdentical=True,peak=float(np.max(np.abs(a))),rmsDbfs=20*math.log10(rms(a)),minimum50msRmsDbfs=20*math.log10(min(windows)),clipping=0,nonfinite=0,clockReferenceMaxError=clock_error,events=event_metrics,sha256=sha((out/(name+'.wav')).read_bytes()))
        browser.close()
    rev=[e for e in policies['Reversible']['events'] if e['kind']=='reverse']; assert len(rev)==1 and rev[0]['weightsBefore']==rev[0]['weightsAfter']
    t=rev[0]['tick']; assert np.array_equal(audio['Baseline'][:t*4800],audio['Reversible'][:t*4800]); assert np.array_equal(audio['Baseline'][t*4800],audio['Reversible'][t*4800])
    result=dict(status='PASS_TECHNICAL_ONLY',browser=version,source=entry,originalSha256=ORIGINAL,archiveSha256=ARCHIVE,frames=LENGTH,sampleRate=SR,channels=2,pcmBits=16,sourceOffsetFrames=OFFSET,prerollFrames=PRE,edgeFadeFrames=EDGE,policies=metrics,identityControl=control,reverse=rev[0],pcmEqualThroughReversal=True)
    put(out/'qa.json',result); print(json.dumps(result,indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive',type=pathlib.Path);p.add_argument('out',type=pathlib.Path);p.add_argument('--chromium',default='/usr/bin/chromium');a=p.parse_args();main(a.archive,a.out,a.chromium)
