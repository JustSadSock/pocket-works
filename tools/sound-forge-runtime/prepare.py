"""Extract exact accepted resources without modifying original masters."""
import pathlib,sys,zipfile,hashlib,json,wave,io
root=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=False)
pins={'living.zip':'be8b6b76c91de16fef5ebb229d27e491e28733e53706869f4cdc42db218678a3','transfer.zip':'e13045ace5bcf90e27e1839ee418324dea58b5ca44f3e5dbac0845eb78ae5b27','olive.zip':'e18e48973ac1dc9aedb1659b0fd3e87efe196b584fa6df4f8790e4d039755aee'}
sha=lambda b:hashlib.sha256(b).hexdigest()
for name,digest in pins.items():
    assert sha((root/name).read_bytes())==digest,name
    with zipfile.ZipFile(root/name) as z:assert z.testzip() is None
with zipfile.ZipFile(root/'olive.zip') as z:
    assert sha(z.read('the-olive-courtyard.wav'))=='83a3d31e11000d1df7a7b5a2e44c19c1aa3327a097f496a4316a05f00d5a7d7f'
resources={}
def extract(z,entry,name,region=None):
    b=z.read(entry);p=out/name
    if region:
        with wave.open(io.BytesIO(b)) as r:
            params=r.getparams();r.setpos(round(region[0]*r.getframerate()));pcm=r.readframes(round((region[1]-region[0])*r.getframerate()))
        with wave.open(str(p),'wb') as w:w.setparams(params);w.writeframes(pcm)
    else:p.write_bytes(b)
    resources[name]={'source':entry,'sourceSha256':sha(b),'sha256':sha(p.read_bytes()),'regionSeconds':region}
with zipfile.ZipFile(root/'living.zip') as z:
    assert sha(z.read('environment/master.wav'))=='4c2c83ce8530803b6621cb13bc7c439c79820e18507e25aa4d987ba0bc038802'
    assert sha(z.read('inputs/rain.wav'))=='4a2010372131120cacf86e33a6aa729e96754b4214a30e9f8cf19a07b40ee7c5'
    extract(z,'inputs/rain.wav','rain.wav',[8,18.7])
    for i in range(4):extract(z,f'inputs/causal-pack/derived/terrain-track-{i}.wav',f'step-{i}.wav')
with zipfile.ZipFile(root/'transfer.zip') as z:
    assert sha(z.read('door/master.wav'))=='c7a117d125f9b1cf956734cbb1ab3189d848fc29fb13943548fa44291f58edd0'
    extract(z,'gestures/derived/gesture-knocker.wav','knock.wav')
    extract(z,'gestures/derived/gesture-opening.wav','open.wav')
(out/'resources.json').write_text(json.dumps(resources,indent=2)+'\n')
