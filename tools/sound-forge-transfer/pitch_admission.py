"""Independent wide-band pitch diagnosis; expected MIDI is used only for admission."""
import math
import numpy as np
from scipy.signal import correlate,find_peaks
SR=48000
def midi(hz):return 69+12*math.log2(hz/440)
def refine(v,i):
    if i<=0 or i>=len(v)-1:return float(i)
    a,b,c=map(float,v[i-1:i+2]);den=a-2*b+c
    return i+float(np.clip(.5*(a-c)/den,-.5,.5)) if abs(den)>1e-12 else float(i)
def acf(x):
    x=np.asarray(x,dtype=np.float64);x=x-np.mean(x)
    n=len(x);v=correlate(x,x,mode='full',method='fft')[n-1:]
    e=np.concatenate(([0.],np.cumsum(x*x)))
    k=np.arange(n)
    den=np.sqrt(np.maximum(0,e[n-k]*(e[n]-e[k])))
    return np.divide(v,den,out=np.zeros(n),where=den>1e-15)
def spectrum(x):
    nfft=1<<int(math.ceil(math.log2(len(x)*4)))
    mag=np.abs(np.fft.rfft((x-np.mean(x))*np.hanning(len(x)),n=nfft))
    bins=find_peaks(mag)[0];bins=[i for i in bins if 45<=i*SR/nfft<=8000]
    if not bins:return []
    peak=max(mag[i] for i in bins)
    return [dict(hz=float(refine(np.log(np.maximum(mag,1e-20)),i)*SR/nfft),relative=float(mag[i]/peak)) for i in sorted(bins,key=lambda i:-mag[i])[:24] if mag[i]>=peak*.035]
def window(x,start,end,expected):
    y=x[round(start*SR):round(end*SR)]
    if len(y)<round(.12*SR):return None
    rms=float(np.sqrt(np.mean(y*y)))
    if rms<1e-8:return None
    c=acf(y);lo=math.floor(SR/1500);hi=min(math.ceil(SR/65),len(c)-2)
    peaks=[int(i) for i in find_peaks(c)[0] if lo<=i<=hi and c[i]>.55]
    sp=spectrum(y);total=sum(p['relative']**.7 for p in sp)
    candidates=[]
    for i in peaks:
        f=SR/refine(c,i);fit=0.;harm=[]
        for p in sp:
            h=max(1,round(p['hz']/f))
            # tolerate finite window resolution and mild string inharmonicity.
            if abs(p['hz']-h*f)<=max(7.,p['hz']*.013):
                fit+=p['relative']**.7;harm.append(h)
        fit=fit/max(total,1e-15)
        gcd=math.gcd(*harm) if harm else 0
        candidates.append(dict(hz=float(f),midi=midi(f),correlation=float(c[i]),harmonicFit=float(fit),harmonicGcd=gcd))
    # A period must explain observed harmonic peaks. Prefer shortest credible period,
    # not a subharmonic with near-identical autocorrelation.
    valid=[p for p in candidates if p['harmonicFit']>=.70 and p['harmonicGcd']==1]
    best=None
    if valid:
        maxcorr=max(p['correlation'] for p in valid)
        strong=[p for p in valid if p['correlation']>=max(.55,maxcorr*.90)]
        best=max(strong,key=lambda p:p['hz'])
    # Old near-expected estimator is retained verbatim as a diagnostic, not as a fallback.
    lags=np.arange(max(2,math.floor(SR/(expected*2**(.65/12)))),math.ceil(SR/(expected*2**(-.65/12)))+1)
    raw=np.array([np.dot(y[:-k],y[k:])/max(np.linalg.norm(y[:-k])*np.linalg.norm(y[k:]),1e-12) for k in lags])
    i=int(np.argmax(raw));legacy_hz=SR/(float(lags[i])+refine(raw,i)-i)
    return dict(start=start,end=min(end,start+len(y)/SR),rms=rms,estimate=best,legacy=dict(hz=legacy_hz,cents=1200*math.log2(legacy_hz/expected),correlation=float(raw[i])),spectralPeaks=sp[:8],candidates=sorted(candidates,key=lambda p:-p['correlation'])[:12])
def diagnose(a,nominal):
    expected=440*2**((nominal-69)/12)
    windows=[window(a,s,e,expected) for s,e in [(0,.18),(.055,.35),(.22,.48),(.45,.72),(.70,.97),(.95,1.22)]]
    windows=[w for w in windows if w is not None]
    for w in windows:
        if w['estimate']:w['estimate']['cents']=1200*math.log2(w['estimate']['hz']/expected)
    sustain=[w['estimate'] for w in windows if w['start']>=.055 and w['estimate'] and w['rms']>=max(v['rms'] for v in windows)*.035]
    # Require a stable cluster in at least two independent, non-overlapping sustain windows.
    clusters=[]
    for i,p in enumerate(sustain):
        group=[q for q in sustain if abs(q['midi']-p['midi'])<=.25]
        clusters.append(group)
    cluster=max(clusters,key=lambda g:(len(g),sum(p['correlation'] for p in g)),default=[])
    measured=float(np.median([p['midi'] for p in cluster])) if cluster else None
    freq=440*2**((measured-69)/12) if measured is not None else None
    corr=min((p['correlation'] for p in cluster),default=0.)
    independent=any(w['estimate'] in cluster and v['estimate'] in cluster and w['end']<=v['start'] for w in windows for v in windows if w['estimate'] and v['estimate'])
    stable=len(cluster)>=2 and independent and len(cluster)>len(sustain)/2
    cents=100*(measured-nominal) if measured is not None else None
    passed=bool(stable and all(abs(p['midi']-nominal)<=.65 and p['correlation']>.55 for p in cluster))
    return dict(expectedHz=expected,fundamentalHz=freq,measuredMidi=measured,cents=cents,correlation=corr,stable=stable,independentWindows=independent,consensusWindows=len(cluster),usableWindows=len(sustain),windows=windows,pitchPassed=passed,reason='stable fundamental within original bounds' if passed else 'no stable fundamental' if not stable else 'stable fundamental outside original pitch tolerance')
def selftest():
    t=np.arange(SR*1.25)/SR
    # Fundamental hidden by strong second harmonic but present in the spectrum.
    f=493.883301;env=np.exp(-2*t)
    good=(.22*np.sin(2*np.pi*f*t)+.8*np.sin(4*np.pi*f*t)+.35*np.sin(6*np.pi*f*t))*env
    wrong=np.sin(2*np.pi*440*t)*env
    octave=np.sin(2*np.pi*f*2*t)*env
    assert diagnose(good,71)['pitchPassed']
    assert not diagnose(wrong,71)['pitchPassed']
    assert not diagnose(octave,71)['pitchPassed']
if __name__=='__main__':selftest()
