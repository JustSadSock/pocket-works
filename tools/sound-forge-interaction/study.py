"""One new study, unchanged shared language renderer and attack calibration."""
import pathlib,sys,tempfile,shutil,zipfile,json,hashlib
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'sound-forge-language'))
import qualify as language
from global_author import load,put,sha,require,frames
from interaction import validate
def main(archives,out):
    out.mkdir();frozen=archives/'copper.zip'
    require(sha(frozen)=='dcbbd30110f3335d0594f9e309cf24ceaaf98cc82a8b3328da3c9c1136a358e1','Frozen Copper archive')
    with zipfile.ZipFile(frozen) as z:
        require(z.namelist()==['copper-and-sunlight.wav'] and hashlib.sha256(z.read(z.namelist()[0])).hexdigest()=='ae22c31b0d8f832905b948e90c81e4e8a960c01f186d7529a15bf4404dce3287','Frozen Copper master')
    banks=language.prepare(archives,out/'inputs');score=load(HERE/'score.json');model=load(HERE/'language.json');plan=load(HERE/'interaction.json')
    require(30<=score['duration']<=45,'Duration');turns=validate(score,plan)
    # A physical piano key cannot have two simultaneous held-key requests.
    # Allow natural release overlap on re-articulation; reject overlapping holds.
    from language import compile_language
    held={}
    for n in compile_language(score,model):
        if n['part']!='piano':continue
        require(held.get(n['midi'],-1)<=n['targetFrame'],'Conflicting piano key '+n['id'])
        held[n['midi']]=n['targetFrame']+n['holdFrames']
    with tempfile.TemporaryDirectory() as t:
        t=pathlib.Path(t);language.render(score,model,banks,out/'ensemble');language.render(score,model,banks,t/'repeat');language.render(score,model,banks,t/'alternate',3.5)
        report=language.verify(score,model,out/'ensemble',t/'repeat',t/'alternate')
    stems={s:language.readpcm(out/'ensemble'/('stem-'+s+'.wav')) for s in ('piano','guitar')}
    for t in turns:
        lo=2*frames(model['leadIn']+t['start']*60/score['bpm']);hi=2*frames(model['leadIn']+t['end']*60/score['bpm'])
        rms={s:float(20*np.log10(max(np.sqrt(np.mean((v[lo:hi]/32768.)**2)),1e-10))) for s,v in stems.items()}
        t['rmsDbfs']=rms;t['leadMinusPartnerDb']=rms[t['lead']]-rms['piano' if t['lead']=='guitar' else 'guitar']
    report['interaction']=turns;report['frozenCopperVerified']=True
    (out/'review').mkdir();shutil.copyfile(out/'ensemble'/'master.wav',out/'review'/'the-olive-courtyard.wav')
    put(out/'interaction.json',plan);put(out/'qualification.json',report);print(json.dumps(report,indent=2))
    put(out/'inventory.json',{str(p.relative_to(out)):sha(p) for p in sorted(out.rglob('*')) if p.is_file() and not p.is_relative_to(out/'inputs')})
if __name__=='__main__':main(pathlib.Path(sys.argv[1]).resolve(),pathlib.Path(sys.argv[2]).resolve())
