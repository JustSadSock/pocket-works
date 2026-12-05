"""Event-only caller fixture; existing Forge planner, no scene audio rendering."""
import argparse, copy, hashlib, json, pathlib, random, sys, tempfile, wave
from collections import Counter
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from global_author import action_graph, acoustic_layers, partitions, frames, secs, seed, SR, sha, load, rnd, UniversalPack
from source_pack import safe_unpack

BASE = '6021b25c362d5a4e2e4b2402cdd76f5a2dce0a5c'
LOCK_SHA = '566159117654d254b90d1e7ddfae0786cb177cfd73bdef7f49c84f0c35785179'
PORTABLE_SHA = 'ec6e702342d63655bc7d97b5cdd7fbf0201f221c2f09a58df1b103032bf0d664'
PINS = {'sound-forge-causal/global_author.py':'44d74bc81180a3d2f8d8a23975d2edd75d317108',
        'sound-forge-composable/source_pack.py':'e7e832d573822096c5ee4d477818300431ab47d1',
        'sound-forge-reusable/author.py':'da7ab56f038bd7818653da61fb604bbddb650fbd',
        'sound-forge-composable/source-lock.json':'f93ddd7ab1ebff09d8257056ecee0e50b932d2d3'}
SEMANTIC = dict(object='wet-track', character='recorded-footstep', role='footfall', minConfidence=.8)

def canonical(x):
    return json.dumps(x, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()

def digest(x):
    return hashlib.sha256(canonical(x)).hexdigest()

def git_blob(path):
    b = path.read_bytes()
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()

def request(scenario):
    # Explicit caller-authored times, not a gait/physics solver. Pausing freezes the movement clock.
    limit = scenario['durationMs']; contact = scenario['contactMs']; actors = []
    delay = round(scenario['context']['reflectionDelay']*1000) if scenario['context']['reflectionGain'] else 0
    for a in scenario['actors']:
        pause = a.get('pauseMs'); paused = pause[1]-pause[0] if pause else 0
        def point(t):
            moving = t-(max(0,min(t,pause[1])-pause[0]) if pause else 0)
            return [t/1000, *[round(x+v*moving/1000,6) for x,v in zip(a['start'],a['velocity'])]]
        trajectory = [point(t) for t in ([0,*pause,limit] if pause else [0,limit])]
        actions = []; rng = random.Random(seed(scenario['seed'],a['id'],'intensity'))
        for i,t in enumerate(range(a['phaseMs'],limit-paused,a['intervalMs'])):
            at = t+(paused if pause and t>=pause[0] else 0)
            if at+contact+delay>limit: break
            foot = a['firstFoot'] if i%2==0 else ('right' if a['firstFoot']=='left' else 'left')
            actions.append(dict(id=f'step-{i:03}',at=at/1000,type='step',phase=foot,intensity=round(rng.uniform(.44,.72),4),primary=dict(material='stone',interaction='footstep',semantic=SEMANTIC.copy(),stem='footfalls',duration=contact/1000,gain=.92,variation=.8,offset=[-.11 if foot=='left' else .11,0])))
        actors.append(dict(id=a['id'],trajectory=trajectory,actions=actions,rules=[]))
    return dict(version=1,duration=limit/1000,seed=scenario['seed'],context=scenario['context'],actors=actors)

def plan(pack,config,batch_sizes,reverse=False):
    # Existing API permits <=8 actors per call. Keep each actor intact and globally select takes once.
    actor_ids=[a['id'] for a in config['actors']]; assert len(set(actor_ids))==len(actor_ids)
    actor_list=list(reversed(config['actors'])) if reverse else config['actors']
    assert sum(batch_sizes)==len(actor_list) and all(1<=n<=8 for n in batch_sizes)
    graphs=[]; i=0
    for n in batch_sizes:
        graphs.append(action_graph(dict(config,actors=actor_list[i:i+n]))); i+=n
    result=dict(frames=frames(config['duration']),actions=[],events=[])
    for key in ('actions','events'):
        result[key]=sorted([r for g in graphs for r in g[key]],key=lambda r:(r['atFrame'],r['id']))
    items=acoustic_layers(pack,config,result)
    return result,items

def ledger_from_partitions(items,graph,width):
    # Reconstruct absolute schedule from operation-relative layer offsets, using the actual partitioner.
    ids={item['layer']['id']:e['id'] for item,e in zip(items,graph['events'])}
    assert len(ids)==len(items)==len(graph['events'])
    result=[]; sizes=[]; scene=graph['frames']
    for stem,group in partitions(items,width):
        start=min(e['atFrame'] for e in group); sizes.append(len(group))
        for item in group:
            layer=copy.deepcopy(item['layer']); layer['at']=rnd(secs(item['atFrame']-start))
            end=start+frames(layer['at'])+frames(layer['duration'])+frames(layer.get('delay',{}).get('seconds',0))
            assert end+2<=scene and end+2-start<=12*SR
            result.append(dict(id=ids[layer['id']],atFrame=start+frames(layer['at']),stem=stem,take=layer['source'],sourceSha256=item['entry']['sha256'],durationFrames=frames(layer['duration']),endFrame=end,pan=layer['pan'],gain=layer['gain'],filter=layer['filter'],envelope=layer['envelope'],delay=layer.get('delay')))
    return sorted(result,key=lambda x:(x['atFrame'],x['id'])), sizes

def concurrency(records,tail):
    # Half-open intervals; end-before-start on ties. Reflections may overlap dry contacts.
    points=[]
    for e in records:
        points.extend([(e['atFrame'],1),(e['endFrame'] if tail else e['atFrame']+e['durationFrames'],-1)])
    active=peak=0; first=None
    for t,delta in sorted(points):
        active+=delta; assert active>=0
        if active>peak: peak=active;first=t
    assert active==0
    # Independent boundary count, not a second scheduler.
    assert peak==max(sum(e['atFrame']<=t<(e['endFrame'] if tail else e['atFrame']+e['durationFrames']) for e in records) for t in {e['atFrame'] for e in records})
    return dict(peak=peak,firstPeakFrame=first)

def run(archives,out):
    for rel,pin in PINS.items(): assert git_blob(HERE.parent.parent/rel)==pin,rel
    lock=HERE.parent.parent/'sound-forge-composable'/'source-lock.json'; assert sha(lock)==LOCK_SHA
    lock_data=load(lock); spec=next(x for x in lock_data['archives'] if x['id']=='practical')
    bank=next(b for b in lock_data['banks'] if b['id']=='terrain')
    scenario=load(HERE/'scenario.json'); config=request(scenario); assert len(config['actors'])==12
    assert len({a['intervalMs'] for a in scenario['actors']})==len({a['phaseMs'] for a in scenario['actors']})==12
    assert len({tuple(a['start']) for a in scenario['actors']})==12
    # Load only the frozen terrain bank via its existing copy method, avoiding unrelated coin decoding/cuts.
    with tempfile.TemporaryDirectory() as tmp:
        root=pathlib.Path(tmp); source=root/'practical'; safe_unpack(archives/'practical.zip',source,spec['sha256'])
        pack=UniversalPack.__new__(UniversalPack); pack.root=root/'pack'; pack.root.mkdir(); (pack.root/'derived').mkdir()
        pack.catalog={};pack.sources={};pack.report=[];pack.archives={'practical':source}
        pack.copy_bank(bank,source)
        selected=pack.contacts('stone','footstep',SEMANTIC); assert [x['id'] for x in selected]==[f'terrain-track-{i}' for i in range(4)]
        source_rows=[]
        for s in selected:
            path=pack.sample_file(s); original=pack.sources[s['provenance']]
            with wave.open(str(path),'rb') as w:
                assert (w.getframerate(),w.getnchannels(),w.getsampwidth())==(SR,1,2); n=w.getnframes()
            assert frames(scenario['contactMs']/1000)<=n
            source_rows.append(dict(id=s['id'],sha256=s['sha256'],frames=n,provenance=s['provenance'],originalSha256=original['sha256'],semantic=s['semantic']))
        assert len({s['sha256'] for s in source_rows})==4
        try: action_graph(config)
        except ValueError as exc: assert 'actors' in str(exc)
        else: raise AssertionError('Expected existing eight-actor cap')
        graph,items=plan(pack,config,[6,6]);
        assert graph==plan(pack,request(scenario),[6,6])[0]
        for sizes,reverse in [([8,4],False),([3,3,3,3],True),([1]*12,True)]:
            g,it=plan(pack,config,sizes,reverse); assert canonical(g)==canonical(graph) and canonical(it)==canonical(items)
        events=graph['events']; actions=graph['actions']; assert len(events)==len(actions)==len({e['id'] for e in events})==len({(e['actor'],e['atFrame']) for e in events})
        assert [e['parent'] for e in events]==[a['id'] for a in actions]
        assert events==sorted(events,key=lambda e:(e['atFrame'],e['id']))
        per_actor={}; usage=Counter(e['take'] for e in events); assert set(usage)=={s['id'] for s in selected}
        for a in scenario['actors']:
            es=[e for e in events if e['actor']==a['id']]; aa=[q for q in actions if q['actor']==a['id']]
            assert es and len(es)==len(aa) and len({e['take'] for e in es})>=2
            assert all(x['take']!=y['take'] for x,y in zip(es,es[1:]))
            assert all(x['phase']!=y['phase'] for x,y in zip(aa,aa[1:]))
            assert all(e['atFrame']==q['atFrame'] and e['actorPosition']==q['position'] for e,q in zip(es,aa))
            intervals=[y['atFrame']-x['atFrame'] for x,y in zip(es,es[1:])]
            expected=frames(a['intervalMs']/1000); pause=a.get('pauseMs')
            if pause:
                lo,hi=map(lambda x:frames(x/1000),pause); extra=hi-lo
                assert intervals.count(expected+extra)==1 and set(intervals)=={expected,expected+extra}
                before=[e for e in es if e['atFrame']<lo]; after=[e for e in es if e['atFrame']>=hi]
                assert before and after and len(before)+len(after)==len(es)
                assert before[-1]['atFrame']+frames(.425)<=lo
                traj=next(x['trajectory'] for x in config['actors'] if x['id']==a['id']);assert traj[1][1:]==traj[2][1:]
                pause_receipt=dict(actor=a['id'],startFrame=lo,endFrame=hi,lastBefore=before[-1]['atFrame'],firstAfter=after[0]['atFrame'],stationaryPosition=traj[1][1:],noTailDuringPause=True)
            else: assert set(intervals)=={expected}
            assert es[0]['actorPosition']!=es[-1]['actorPosition']
            per_actor[a['id']]=dict(contacts=len(es),intervalMs=a['intervalMs'],phaseMs=a['phaseMs'],takes=dict(Counter(e['take'] for e in es)))
        ledger,sizes=ledger_from_partitions(items,graph,4); ops={'4.0':sizes}
        for width in (2.7,.5):
            g,it=plan(pack,config,[6,6]); alt,sizes=ledger_from_partitions(it,g,width);assert canonical(alt)==canonical(ledger);ops[str(width)]=sizes
        # Exact bijection to the event graph, including source selection and timing.
        for e,r,item in zip(events,ledger,items):
            assert e['id']==r['id'] and e['take']==r['take'] and e['atFrame']==r['atFrame'] and item['entry']['id']==r['take']
            assert r['sourceSha256']==next(s['sha256'] for s in source_rows if s['id']==r['take'])
        output=dict(base=BASE,seed=config['seed'],sampleRate=SR,frames=graph['frames'],surface=scenario['surface'],sources=source_rows,actors=per_actor,pause=pause_receipt,events=[dict(e,sourceSha256=r['sourceSha256'],durationFrames=r['durationFrames'],endFrame=r['endFrame'],phase=a['phase']) for e,r,a in zip(events,ledger,actions)])
        out.mkdir(parents=True,exist_ok=True)
        # One event per line makes evidence review and exact file transport straightforward.
        header={k:v for k,v in output.items() if k!='events'}
        lines=[json.dumps(header,sort_keys=True,allow_nan=False)[:-1]+',"events":[']+[json.dumps(e,sort_keys=True,allow_nan=False)+(',' if i+1<len(events) else '') for i,e in enumerate(output['events'])]+[']}']
        (out/'events.json').write_text('\n'.join(lines)+'\n')
        report=dict(status='PASS_EVENT_SCHEDULING_ONLY',base=BASE,plannerPins=PINS,sourceLockSha256=LOCK_SHA,practicalArchiveSha256=spec['sha256'],portableArtifactSha256=PORTABLE_SHA,actors=12,contacts=len(events),uniqueEventIds=len({e['id'] for e in events}),duplicateContacts=0,sourceUsage=dict(usage),perActor=per_actor,pause=pause_receipt,graphCanonicalSha256=digest(graph),operationLedgerSha256=digest(ledger),eventsFileSha256=sha(out/'events.json'),operationSizes=ops,actorBatching=['6+6','8+4','3+3+3+3 reversed','12 single actors reversed'],sameSeedRepeat=True,partitionIndependent=True,dryConcurrency=concurrency(ledger,False),contactIncludingReflectionConcurrency=concurrency(ledger,True),rendered=False,limitations=['Native action_graph caps a call at eight actors; caller-side grouping, not native 12-actor API qualification.','Four distinct cuts from the existing wet-track recording, not four independent field recordings.','Concurrency is planned occupancy, not measured audible voices or runtime performance.'])
        (out/'qa.json').write_text(json.dumps(report,indent=2,sort_keys=True,allow_nan=False)+'\n')
        print(json.dumps(report,indent=2))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archives',type=pathlib.Path);p.add_argument('out',type=pathlib.Path);a=p.parse_args();run(a.archives,a.out)
