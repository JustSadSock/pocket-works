"""Native offline qualification, caller JSON is external to compiler."""
import copy, hashlib, json, pathlib, subprocess, sys, tempfile, wave
import numpy as np
from author import Pack, compile_authoring, load
root=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve()
fixtures=pathlib.Path(__file__).resolve().parent
engine=fixtures.parent/'audio-forge/run_manifest.mjs'
pack=Pack(root)
out.mkdir()
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def render(request,dest):
    compile_authoring(pack,request,dest)
    subprocess.run(['node',str(engine),'--manifest',str(dest/'manifest.json'),'--base',str(dest)],check=True)
    with wave.open(str(dest/'authored.wav'),'rb') as w:
        assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(2,2,48000)
        assert w.getnframes()==round(request['duration']*48000)
        a=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32)
        assert 0<max(abs(a))<32768
    return digest(dest/'authored.wav')
results={}
for name in ('movement','score'):
    request=load(fixtures/(name+'.json'))
    a=render(request,out/name)
    with tempfile.TemporaryDirectory() as tmp:
        b=render(request,pathlib.Path(tmp)/'repeat')
        assert a==b
        mutation=copy.deepcopy(request)
        if name=='movement':mutation['events'][0]['intensity']=.95;mutation['events'][1]['x']=7
        else:mutation['tempo']=95;mutation['notes'][0]['velocity']=112;mutation['notes'][0]['articulation']=.4
        assert render(mutation,pathlib.Path(tmp)/'changed')!=a
        bad=[]
        for key,value in [('version',2),('seed',-1),('duration',13),('unknown',True)]:
            x=copy.deepcopy(request);x[key]=value;bad.append(x)
        if name=='movement':
            for key,value in [('material','unrecorded'),('source','missing'),('at',-1),('duration',.9),('intensity',True),('variation',float('nan'))]:
                x=copy.deepcopy(request);x['events'][0][key]=value;bad.append(x)
        else:
            for key,value in [('midi',0),('velocity',128),('beat',99),('articulation',0),('release',-1)]:
                x=copy.deepcopy(request);x['notes'][0][key]=value;bad.append(x)
            x=copy.deepcopy(request);x['pedal']=[[0,3],[2,4]];bad.append(x)
        for i,x in enumerate(bad):
            p=pathlib.Path(tmp)/('invalid-'+str(i))
            try:compile_authoring(pack,x,p)
            except ValueError:assert not p.exists()
            else:raise AssertionError('Accepted invalid input')
    receipts=load(out/name/'receipts.json')['events']
    assert len(receipts)==len(request['events' if name=='movement' else 'notes'])
    if name=='movement':
        assert len({r['take'] for r in receipts})>=3 and len({r['pan'] for r in receipts})>=3
    else:
        assert {r['layer'] for r in receipts}=={1,2,3}
        assert any(r['pedalOff']>r['keyOff'] for r in receipts)
        assert all(abs(r['root']-r['note']['midi'])<=2 for r in receipts)
    results[name]=dict(sha256=a,deterministic=True,parameterMutation=True,rejected=len(bad),events=len(receipts))
Pack(root)
(out/'qualification.json').write_text(json.dumps(results,indent=2)+'\n')
print(json.dumps(results,indent=2))
