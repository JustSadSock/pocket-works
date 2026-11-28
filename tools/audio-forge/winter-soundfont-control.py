"""Research-only TimGM comparison using the previously owner-accepted expressive method.
Same corrected score excerpt, not a new composition or legal release candidate."""
import importlib.util,pathlib,sys,json,hashlib,wave,time,resource,math
import numpy as np
root=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('accepted_engine',root/'lanterns-of-home.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def main(out,font):
    start=time.perf_counter();out=pathlib.Path(out);font=pathlib.Path(font)
    assert m.sha(font)==m.SFHASH
    r=json.loads((out/'excerpt-recipe.json').read_text());seconds=r['seconds'];m.BEAT=.75;m.BPM=80;m.TAIL=0
    m.SECTIONS=[('transition',0,2),('current',2,7)]
    gm={'violin':40,'cello':42,'clarinet':71,'flute':73,'horn':60,'trumpet':56}
    # Reuse the existing accepted-method synth (including its internal reverb).
    # Keep original instrument IDs; the existing overlap rules apply only to supported roles.
    m.PARTS={t['id']:(gm[t['id']],round(64+48*t['pan']),t['gain']) for t in r['tracks']}
    events=[]
    for t in r['tracks']:
        for n in t['notes']:
            events.append(dict(part=t['id'],beat=n['start']/.75,duration=n['duration']/.75,midi=n['midi'],velocity=round(35+65*max(p['value'] for p in n['curve'])),phrase=0))
    def render():
        result={}
        for k in m.PARTS:
            t=time.perf_counter();print('BEGIN SoundFont',k,flush=True)
            result[k]=m.synth_part(events,k,font,seconds,True,meter=3,reverb=False)
            print('END SoundFont',k,time.perf_counter()-t,flush=True)
        return result
    a=render();b=render()
    for k in a:assert np.array_equal(a[k],b[k]),k
    def pcm(p):
        with wave.open(str(p),'rb') as w:
            assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(48000,2,2)
            return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32).reshape(-1,2)
    orig=pcm(out/'original-master.wav');corrected=pcm(out/'corrected-master.wav')
    # Same fixed scalar for all SoundFont tracks, no independent stem normalization.
    # Backend-native gain differs from the recorded engine, hence matched masters as well.
    raw=sum(a.values());g=min(1,.78/max(np.max(abs(raw)),*(np.max(abs(v)) for v in a.values())))
    stems={k:np.rint(v*g*32767).astype(np.int32) for k,v in a.items()}
    master=sum(stems.values());assert np.max(abs(master))<32768
    files=[m.save(out/('soundfont-'+k+'.wav'),v) for k,v in stems.items()]
    files.append(m.save(out/'soundfont-master.wav',master))
    rms=lambda x:float(np.sqrt(np.mean(x.astype(np.float64)**2)))
    target=min(map(rms,(orig,corrected,master)))
    for name,x in [('original',orig),('corrected',corrected),('soundfont',master)]:
        files.append(m.save(out/('threeway-'+name+'-matched.wav'),np.rint(x*target/rms(x)).astype(np.int32)))
    solo_targets={}
    for k in stems:
        controls=[pcm(out/('original-'+k+'.wav')),pcm(out/('corrected-'+k+'.wav')),stems[k]]
        level=min(map(rms,controls));assert level>0,k
        solo_targets[k]=level/32767
        for name,x in zip(('original','corrected','soundfont'),controls):
            files.append(m.save(out/('solo-'+k+'-'+name+'-matched.wav'),np.rint(x*level/rms(x)).astype(np.int32)))
    (out/'soundfont-report.json').write_text(json.dumps(dict(approval='research-only',soundfontSha256=m.SFHASH,events=events,parts=m.PARTS,files=files,deterministic=True,commonBackendGain=float(g),matchedRms=target/32767,soloMatchedRms=solo_targets,wallSeconds=time.perf_counter()-start,maxRssKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,reverb=False,scope='Same corrected pitches and timing; previously accepted expressive SoundFont renderer, internal reverb disabled for this control; approximate overlap; native instrument gain differs. Rights unresolved; no production gate.'),indent=2)+'\n')
if __name__=='__main__':main(*sys.argv[1:])
