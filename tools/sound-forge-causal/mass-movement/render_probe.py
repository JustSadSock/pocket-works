"""First audio realization: caller-only qualification of the frozen 150-contact plan."""
import argparse, copy, json, pathlib, shutil, subprocess, tempfile, time, wave
import numpy as np
import probe
from probe import HERE, PINS, LOCK_SHA, SEMANTIC, git_blob, digest, canonical, request, plan, ledger_from_partitions
from global_author import frames, secs, rnd, SR, sha, load, put, partitions, manifest, operation_path, invoke, UniversalPack, action_graph
from source_pack import safe_unpack

HEAD = '978ab3acbb28c55c115078e5afeab22a0b62efe1'
GRAPH = '7cba5cc7ed63ab0be269a92e6ec37c84285e7d996b43a06de6723e815b6cc394'
LEDGER = '563511bc8db4999b86ce8125ee7a5b7128cc21e7797a176bf0a9500fae7bfeb1'
EVENTS = 'e461adb1aa8bd04adf945f1d1db2ad8395dd6dfe08a24ba21aaeb844e064f3ac'
QA = '192a77a9921b78c83308c42cb6a35b0fc343827b8e390569fb8cc6bc55d9a9d0'
TOOLS = HERE.parent.parent
PINNED = dict(PINS, **{'audio-forge/programmable.mjs':'67b87f8add3dde53a76d8c60810a0545fbbf5f10', 'audio-forge/sample-library.mjs':'ccffb5ae196e7081a51606c37aea5c956eb86f4e', 'sound-forge-composable/mix.mjs':'89e7557f600379213e0bd060ba68e787d7c8d148', 'sound-forge-causal/mass-movement/probe.py':'2ca593d87ec98a3f18d364c401e6121b8aeccc90', 'sound-forge-causal/mass-movement/scenario.json':'2f7bac72271a1e547e663f0d97aa7b1abd2ae981'})

def pcm(path):
    with wave.open(str(path),'rb') as w:
        assert (w.getframerate(),w.getnchannels(),w.getsampwidth(),w.getnframes()) == (48000,2,2,384000)
        a=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(np.int32)
    assert a.size==768000 and np.max(np.abs(a))<32767
    return a

def run_one(archives, out, width, frozen):
    lock=TOOLS/'sound-forge-composable'/'source-lock.json'; assert sha(lock)==LOCK_SHA
    data=load(lock); spec=next(x for x in data['archives'] if x['id']=='practical'); bank=next(b for b in data['banks'] if b['id']=='terrain')
    with tempfile.TemporaryDirectory() as tmp:
        root=pathlib.Path(tmp); source=root/'practical'; safe_unpack(archives/'practical.zip',source,spec['sha256'])
        pack=UniversalPack.__new__(UniversalPack); pack.root=root/'pack'; pack.root.mkdir(); (pack.root/'derived').mkdir()
        pack.catalog={};pack.sources={};pack.report=[];pack.archives={'practical':source};pack.copy_bank(bank,source)
        config=request(load(HERE/'scenario.json')); assert len(config['actors'])==12 and config['seed']==641292
        try: action_graph(config)
        except ValueError as exc: assert 'actors' in str(exc)
        else: raise AssertionError('Native limit changed')
        graph,items=plan(pack,config,[6,6]); ledger,sizes=ledger_from_partitions(items,graph,width)
        assert digest(graph)==GRAPH and digest(ledger)==LEDGER and len(items)==150
        assert len(set(r['id'] for r in ledger))==150
        assert {r['take']:sum(s['take']==r['take'] for s in ledger) for r in ledger}=={'terrain-track-0':43,'terrain-track-1':29,'terrain-track-2':39,'terrain-track-3':39}
        assert [dict(e,sourceSha256=r['sourceSha256'],durationFrames=r['durationFrames'],endFrame=r['endFrame'],phase=a['phase']) for e,r,a in zip(graph['events'],ledger,graph['actions'])]==frozen['events']
        out.mkdir(); (out/'operations').mkdir(); ops=[]; expected={it['layer']['id']:(r,it) for r,it in zip(ledger,items)}
        start_time=time.perf_counter()
        for i,(stem,group) in enumerate(partitions(items,width)):
            oid,dest=operation_path(out,i); start=min(e['atFrame'] for e in group); layers=[]; entries={}; end=start+frames(.08)
            for e in group:
                l=copy.deepcopy(e['layer']); l['at']=rnd(secs(e['atFrame']-start)); entry=e['entry']
                if entry['id'] not in entries:
                    shutil.copyfile(pack.sample_file(entry),dest/entry['path']); entries[entry['id']]=entry
                end=max(end,e['atFrame']+frames(l['duration'])+frames(l.get('delay',{}).get('seconds',0))+2); layers.append(l)
            assert end<=graph['frames'] and end-start<=12*SR
            manifest(dest,layers,entries,secs(end-start));ops.append(dict(id=oid,stem=stem,atFrame=start,gain=1))
        prep=time.perf_counter()-start_time; start_time=time.perf_counter(); invoke(out,graph['frames'],ops); elapsed=time.perf_counter()-start_time
        receipt=load(out/'mix-receipt.json'); assert receipt['stems']==['footfalls'] and receipt['frames']==384000 and receipt['integerStemSum']
        realized=[]; seen=set()
        for op,rec in zip(load(out/'plan.json')['operations'],receipt['operations'],strict=True):
            base=out/'operations'/op['id']; m=load(base/'manifest.json'); recipe=m['jobs'][0]['recipe']; entries={e['id']:e for e in m['samples']}
            assert op['gain']==rec['gain']==1 and rec['id']==op['id'] and rec['atFrame']==op['atFrame'] and rec['stem']==op['stem'] and rec['layers']==len(recipe['layers'])
            assert rec['endFrame']==op['atFrame']+frames(recipe['duration'])<=384000
            for l in recipe['layers']:
                assert l['id'] not in seen; seen.add(l['id']); r,it=expected[l['id']]; entry=entries[l['source']]
                assert entry==it['entry'] and sha(base/entry['path'])==r['sourceSha256']
                assert dict(l,at=0)==it['layer'] and op['atFrame']+frames(l['at'])==r['atFrame'] and op['stem']==r['stem']
                assert r['endFrame']+2<=rec['endFrame']
                realized.append(dict(r,operation=op['id'],layer=l['id']))
        assert len(seen)==150 and len(realized)==150
        put(out/'realized.json',sorted(realized,key=lambda x:(x['atFrame'],x['id'])))
        # Read-only independent measurement with the same pinned renderer, never replacing invoke/mix.
        subprocess.run(['node',str(HERE/'measure.mjs'),str(out)],check=True)
        a=pcm(out/'master.wav'); b=pcm(out/'stem-footfalls.wav'); assert np.array_equal(a,b)
        last=max(r['endFrame'] for r in ledger); assert not np.any(a.reshape(-1,2)[last:])
        metric=load(out/'measurement.json'); assert metric['contacts']==150 and metric['nonfinite']==0 and metric['clipping']==0 and metric['truncated']==0
        return dict(width=width,operations=len(ops),operationSizes=sizes,contacts=len(realized),preparationSeconds=prep,renderSeconds=elapsed,masterSha256=sha(out/'master.wav'),stemSha256=sha(out/'stem-footfalls.wav'),rawPeak=receipt['rawPeak'],scale=receipt['scale'],rawRms=metric['rawRms'],pcmPeak=float(np.max(abs(a))/32767),pcmRms=float(np.sqrt(np.mean((a/32767)**2))),lastScheduledEndFrame=last,stemReconstruction=True,measurement=metric)

def main(archives,out):
    for rel,pin in PINNED.items(): assert git_blob(TOOLS/rel)==pin,rel
    out.mkdir(parents=True); probe.run(archives,out/'frozen')
    assert sha(out/'frozen'/'events.json')==EVENTS and sha(out/'frozen'/'qa.json')==QA
    frozen=load(out/'frozen'/'events.json'); reports=[]
    for name,width in [('a',4),('b',4),('control',.5)]:
        reports.append(run_one(archives,out/name,width,frozen))
    a,b,c=[out/x for x in ('a','b','control')]; repeat={f:(a/f).read_bytes()==(b/f).read_bytes() for f in ('master.wav','stem-footfalls.wav','plan.json','mix-receipt.json','realized.json','measurement.json')}
    assert all(repeat.values())
    dif=pcm(a/'master.wav')-pcm(c/'master.wav'); stemdif=pcm(a/'stem-footfalls.wav')-pcm(c/'stem-footfalls.wav')
    parity=dict(masterDifferentSamples=int(np.count_nonzero(dif)),masterMaxAbsLsb=int(np.max(abs(dif))),stemDifferentSamples=int(np.count_nonzero(stemdif)),stemMaxAbsLsb=int(np.max(abs(stemdif))))
    ok=not any(parity.values()); report=dict(status='PASS_AUDIO_TECHNICAL' if ok else 'FAIL_PARTITION_PCM',base=HEAD,graphSha256=GRAPH,ledgerSha256=LEDGER,eventsSha256=EVENTS,qaSha256=QA,pins=PINNED,actors=12,contacts=150,sampleRate=48000,channels=2,pcmBits=16,frames=384000,repeatByteIdentical=repeat,partitionParity=parity,renders=reports)
    put(out/'audio-qa.json',report); print(json.dumps(report,indent=2)); assert ok,parity

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archives',type=pathlib.Path);p.add_argument('out',type=pathlib.Path);a=p.parse_args();main(a.archives.resolve(),a.out.resolve())
