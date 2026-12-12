"""Offline source preparation and independent request qualification."""
import copy, json, pathlib, shutil, subprocess, sys, tempfile, wave
import numpy as np
from author import Pack, compile_authoring, load, put, sha
from coin_pack import CoinPack, prepare
base=Pack(sys.argv[1]);source=pathlib.Path(sys.argv[2]);out=pathlib.Path(sys.argv[3])
out.mkdir()
bank=out/'coin-bank';prepare(source,bank)
pack=CoinPack(base,bank)
fixture=pathlib.Path(__file__).with_name('market-request.json')
engine=fixture.parent.parent/'audio-forge'/'run_manifest.mjs'
request=load(fixture)
def render(r,dest,p=pack):
    compile_authoring(p,r,dest)
    subprocess.run(['node',str(engine),'--manifest',str(dest/'manifest.json'),'--base',str(dest)],check=True)
    wav=dest/'authored.wav'
    with wave.open(str(wav),'rb') as w:
        assert (w.getnchannels(),w.getsampwidth(),w.getframerate(),w.getnframes())==(2,2,48000,round(r['duration']*48000))
        a=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.int32)
        assert 0<max(abs(a))<32768
    return sha(wav)
digest=render(request,out/'market')
receipts=load(out/'market'/'receipts.json')['events']
assert len(receipts)==len(request['events']) and len({r['take'] for r in receipts})>=2
assert all(r['take'].startswith('coin-pouch-') for r in receipts)
with tempfile.TemporaryDirectory() as tmp:
    tmp=pathlib.Path(tmp);rebank=tmp/'rebank';prepare(source,rebank)
    assert {str(p.relative_to(bank)):sha(p) for p in bank.rglob('*') if p.is_file()}=={str(p.relative_to(rebank)):sha(p) for p in rebank.rglob('*') if p.is_file()}
    assert render(request,tmp/'repeat',CoinPack(base,rebank))==digest
    changed=copy.deepcopy(request);changed['events'][0]['intensity']=.2;changed['events'][1]['x']=8;changed['seed']+=1
    assert render(changed,tmp/'mutation')!=digest
    bad=copy.deepcopy(request);bad['events'][0]['interaction']='sword-hit'
    try:compile_authoring(pack,bad,tmp/'bad')
    except ValueError:assert not (tmp/'bad').exists()
    else:raise AssertionError('Unrecorded interaction accepted')
    try:compile_authoring(base,request,tmp/'missing-bank')
    except ValueError:assert not (tmp/'missing-bank').exists()
    else:raise AssertionError('Missing bank accepted')
    damaged=tmp/'damaged';shutil.copytree(bank,damaged)
    entry=load(damaged/'catalog.json')[0];p=damaged/entry['path']
    b=bytearray(p.read_bytes());b[-2]^=1;p.write_bytes(b)
    # Even a changed local SHA ledger must not bypass reproduction from the pinned original.
    entries=load(damaged/'catalog.json');entries[0]['sha256']=sha(p);put(damaged/'catalog.json',entries)
    r=load(damaged/'receipt.json');r['cuts'][0]['sha256']=sha(p);put(damaged/'receipt.json',r)
    try:CoinPack(base,damaged)
    except ValueError:pass
    else:raise AssertionError('Tampered bank accepted')
    damaged_source=tmp/'wrong.ogg';b=bytearray(source.read_bytes());b[-1]^=1;damaged_source.write_bytes(b)
    try:prepare(damaged_source,tmp/'wrong-bank')
    except ValueError:assert not (tmp/'wrong-bank').exists()
    else:raise AssertionError('Tampered original accepted')
Pack(sys.argv[1])
result=dict(scope='Technical only; documentary modern coin-pouch excerpts, not historical payment or isolated impacts',sha256=digest,sourceSHA256=load(bank/'receipt.json')['sha256'],bankCount=6,events=len(receipts),distinctUsed=len({r['take'] for r in receipts}),deterministic=True,mutation=True,rejected=4)
put(out/'qualification.json',result)
print(json.dumps(result,indent=2))
