"""Exact integer ablation, no recipe RNG changes or independent normalization."""
import json,pathlib,wave,sys,time
import numpy as np
from acoustic_resynthesis import sha,SR
def read(p):
    with wave.open(str(p),'rb') as w:
        assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(2,2,SR)
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32).reshape(-1,2)
def write(p,x):
    assert np.max(abs(x))<32768
    with wave.open(str(p),'wb') as w:
        w.setparams((2,2,SR,0,'NONE','not compressed'));w.writeframes(x.astype('<i2').tobytes())
def rms(x):return float(np.sqrt(np.mean((x/32767.)**2)))
def db(x):return 20*np.log10(max(rms(x),1e-12))
def main(p):
    p=pathlib.Path(p);start=time.perf_counter();master=read(p/'exact-master.wav');a=read(p/'friction.wav');without=master-a
    assert np.array_equal(read(p/'shutter-0.wav'),master),'manifest exact PCM regression'
    write(p/'ablation-without.wav',without)
    rows=[]
    for i in range(0,len(a),2400):
        m=master[i:i+2400];s=a[i:i+2400];b=without[i:i+2400]
        rows.append(dict(startSeconds=i/SR,fullDbfs=db(m),acousticDbfs=db(s),withoutDbfs=db(b),acousticRelativeDb=db(s)-db(b)))
    # Isolated stem already exported at exact shared gain. Preserve both raw and RMS-matched controls.
    target=min(rms(master),rms(without));matched=[]
    for name,v in [('full',master),('without',without)]:
        k=target/max(rms(v),1e-12);q=np.rint(v*k).astype(np.int32);write(p/('ablation-matched-'+name+'.wav'),q);matched.append(rms(q))
    result=dict(exactManifestPcm=True,windows=rows,matchedRms=matched,
        maxAcousticWindowDb=max(v['acousticDbfs'] for v in rows),wallSeconds=time.perf_counter()-start,
        scope='Quantized same mix ablation, not a perceptual threshold or listener verdict.')
    (p/'ablation.json').write_text(json.dumps(result,indent=2)+'\n')
if __name__=='__main__':main(sys.argv[1])
