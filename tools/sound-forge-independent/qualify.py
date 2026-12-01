"""One music master, one acoustic master. Existing engines; no game/runtime changes."""
import copy,hashlib,json,pathlib,shutil,sys,tempfile,zipfile
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'sound-forge-language'))
import importlib.util
specmod=importlib.util.spec_from_file_location('language_qualifier',HERE.parent/'sound-forge-language'/'qualify.py')
language=importlib.util.module_from_spec(specmod);specmod.loader.exec_module(language)
from language import compile_language
from global_author import load,put,sha,require,frames
from compose import compile_composition,capabilities
from acoustic import qualify as acoustic,resolve
def main(archives,out):
    out.mkdir();banks=language.prepare(archives,out/'inputs')
    for name,digest,member,master in [('copper','dcbbd30110f3335d0594f9e309cf24ceaaf98cc82a8b3328da3c9c1136a358e1','copper-and-sunlight.wav','ae22c31b0d8f832905b948e90c81e4e8a960c01f186d7529a15bf4404dce3287'),('olive','e8f6ab0a210db3339ada90cdb71d1e740fd006a06bb94fb36337dca6df043541','the-olive-courtyard.wav','83a3d31e11000d1df7a7b5a2e44c19c1aa3327a097f496a4316a05f00d5a7d7f')]:
        p=archives/(name+'.zip');require(sha(p)==digest,'Frozen review '+name)
        with zipfile.ZipFile(p) as z:require(hashlib.sha256(z.read(member)).hexdigest()==master,'Frozen master '+name)
    spec=load(HERE/'composition.json');caps=capabilities(banks[1]);score,model,lineage=compile_composition(spec,caps)
    require(60<=score['duration']<=90,'Music duration')
    # Same compiler with different meter/tempo/motif transformation, no renderer or core edit.
    control=copy.deepcopy(spec);control['tempo']=60;control['meter']['weights']=[1,1,1];control['instances'][0]['invert']=2
    c,cm,_=compile_composition(control,caps);require(c['notes']!=score['notes'] and compile_language(c,cm)!=compile_language(score,model),'Transform control')
    held={}
    for n in compile_language(score,model):
        if n['part']=='piano':
            require(held.get(n['midi'],-1)<=n['targetFrame'],'Piano hold overlap '+n['id']);held[n['midi']]=n['targetFrame']+n['holdFrames']
    with tempfile.TemporaryDirectory() as t:
        t=pathlib.Path(t);language.render(score,model,banks,out/'music',window=5);language.render(score,model,banks,t/'repeat',window=5);language.render(score,model,banks,t/'alternate',window=3.5)
        music=language.verify(score,model,out/'music',t/'repeat',t/'alternate')
    put(out/'music'/'composition.json',spec);put(out/'music'/'motif-lineage.json',lineage)
    s=load(HERE/'scene.json');require(30<=s['duration']<=45,'Scene duration')
    scene=acoustic(s,archives/'smithy.zip',out/'acoustic')
    review=out/'review';review.mkdir();shutil.copyfile(out/'music'/'master.wav',review/'the-farther-shore.wav');shutil.copyfile(out/'acoustic'/'render'/'master.wav',review/'at-the-anvil.wav');shutil.copyfile(out/'acoustic'/'ATTRIBUTION.md',review/'ATTRIBUTION.md')
    put(out/'qualification.json',dict(music=music,acoustic=scene,motifLineage=lineage,artisticApproval=False))
    put(out/'inventory.json',{str(p.relative_to(out)):sha(p) for p in sorted(out.rglob('*')) if p.is_file() and not p.is_relative_to(out/'inputs')})
if __name__=='__main__':main(pathlib.Path(sys.argv[1]).resolve(),pathlib.Path(sys.argv[2]).resolve())
