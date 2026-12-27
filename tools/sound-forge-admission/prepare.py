import pathlib,sys,json,zipfile,hashlib,wave,io
archive=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);contract=json.loads(pathlib.Path(__file__).with_name('pilot.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(archive.read_bytes())==contract['archive']['sha256']
out.mkdir(parents=True)
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    inv=json.loads(z.read('archive-sha256.json'))
    assert len(inv)==55 and all(sha(z.read(n))==h for n,h in inv.items())
    receipts=json.loads(z.read('frozen/source-receipts.json'))
    for r in receipts:
        b=z.read('frozen/sources/'+r['file'])
        assert r['license']=='CC0-1.0' and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==r['gitBlob']
    manifests=[json.loads(z.read(n)) for n in ('frozen/manifest.json','manifest.json')]
    for m in manifests:
        for s in m['samples']:
            p=s['path'] if s['path'].startswith('frozen/') else 'frozen/'+s['path']
            assert sha(z.read(p))==s['sha256'] and s['license']=='CC0-1.0' and s['redistribution']
    report=[]
    for r in contract['resources']:
        b=z.read(r['path']);assert sha(b)==r['sha256']
        recipe=next(j['recipe'] for m in manifests for j in m['jobs'] if j['name']==r['id'])
        assert set(r['sourceIds'])=={l['source'] for l in recipe['layers'] if l['type']=='sample'}
        (out/(r['id']+'.wav')).write_bytes(b)
        with wave.open(io.BytesIO(b)) as w:seconds=w.getnframes()/w.getframerate()
        report.append(dict(id=r['id'],sha256=sha(b),bytes=len(b),seconds=seconds,sourceIds=r['sourceIds']))
    # Rain is ONLY a targeted runtime test resource, not admitted to game pilot.
    b=z.read('frozen/rain.wav');assert sha(b)=='e081d22b28b7b757cbbab98098231ab8192030cc9c408efe094fd8401b88c8fb'
    (out/'test-rain.wav').write_bytes(b)
    (out/'receipt.json').write_text(json.dumps(dict(archive=contract['archive'],inventory=55,resources=report,originalSources=receipts,testOnlyRainSHA256=sha(b),productionAdmission=False),indent=2)+'\n')
