"""Global action graph and global piano score, then partition into existing Manifest v2."""
import copy,hashlib,math,pathlib,random,re,shutil,subprocess,sys
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'sound-forge-composable'))
from source_pack import UniversalPack,ident
from author import Pack, acoustic, piano, obj, arr, num, integer, require, local, load, put, sha, SR, rnd
def seed(value,*keys):
    return int.from_bytes(hashlib.sha256((':'.join([str(value),*keys])).encode()).digest()[:4],'little')
def frames(x):return round(x*SR)
def secs(x):return x/SR
def pos(v):
    arr(v,2,2,'position');return tuple(num(i,-90,90,'coordinate') for i in v)
def source_spec(v):
    obj(v,['material','interaction','semantic','stem','duration','gain','variation','offset'],['playback'])
    ident(v['material']);ident(v['interaction']);ident(v['stem'])
    require(v.get('playback','contact') in ('contact','gesture'),'Invalid playback mode');num(v['duration'],.025,8 if v.get('playback')=='gesture' else .38,'contact duration');num(v['gain'],.01,1,'source gain');num(v['variation'],0,1,'variation');pos(v['offset'])
    return v
def action_graph(config):
    obj(config,['version','duration','seed','context','actors'])
    require(type(config['version']) is int and config['version']==1,'Invalid action graph version')
    limit=frames(num(config['duration'],.08,120,'scene duration'));s=integer(config['seed'],0,2**32-1,'seed')
    context=obj(config['context'],['absorption','reflectionDelay','reflectionGain'])
    num(context['absorption'],0,1,'absorption');num(context['reflectionDelay'],.001,.2,'delay');num(context['reflectionGain'],0,.5,'reflection')
    records=[];actions=[];actorids=set()
    for actor in arr(config['actors'],1,8,'actors'):
        obj(actor,['id','trajectory','actions','rules'])
        aid=ident(actor['id']);require(aid not in actorids,'Duplicate actor');actorids.add(aid)
        trajectory=[]
        for point in arr(actor['trajectory'],2,256,'trajectory'):
            arr(point,3,3,'trajectory point')
            t=frames(num(point[0],0,secs(limit),'trajectory time'));p=pos(point[1:])
            require(not trajectory or t>trajectory[-1][0],'Trajectory not increasing');trajectory.append((t,p))
        require(trajectory[0][0]==0 and trajectory[-1][0]==limit,'Trajectory must cover scene')
        def position(t):
            for (a,p),(b,q) in zip(trajectory,trajectory[1:]):
                if a<=t<=b:
                    k=(t-a)/(b-a);return [p[i]+(q[i]-p[i])*k for i in (0,1)]
            raise ValueError('Event outside trajectory')
        rules=[];rids=set()
        for rule in arr(actor['rules'],0,32,'rules'):
            obj(rule,['id','action','phase','probability','delay','correlation','jitter','attachment'])
            rid=ident(rule['id']);require(rid not in rids,'Duplicate reaction rule');rids.add(rid)
            ident(rule['action']);require(rule['phase']=='*' or ident(rule['phase']),'Invalid phase')
            num(rule['probability'],0,1,'reaction probability');arr(rule['delay'],2,2,'reaction delay')
            lo=num(rule['delay'][0],0,8,'min delay');num(rule['delay'][1],lo,8,'max delay')
            num(rule['correlation'],0,1,'reaction intensity correlation');num(rule['jitter'],0,.5,'reaction intensity jitter')
            source_spec(rule['attachment']);rules.append(rule)
        aids=set();last=-1
        for action in arr(actor['actions'],1,256,'actions'):
            obj(action,['id','at','type','phase','intensity','primary'])
            id=ident(action['id']);kind=ident(action['type']);phase=ident(action['phase']);require(id not in aids,'Duplicate action');aids.add(id)
            at=frames(num(action['at'],0,secs(limit),'action time'));require(at>last,'Actor actions must be strictly ordered');last=at
            intensity=num(action['intensity'],.01,1,'action intensity')
            # Phase is explicit data; generic engine does not impose alternating feet or a fixed reaction law.
            parent=aid+'/'+id;actions.append(dict(id=parent,actor=aid,atFrame=at,type=kind,phase=phase,intensity=intensity,position=position(at)))
            def event(eid,attachment,t,strength,rule=None):
                a=source_spec(attachment);x,y=position(t);dx,dy=pos(a['offset'])
                end=t+frames(a['duration'])+(frames(context['reflectionDelay']) if context['reflectionGain'] else 0)
                require(end<=limit,'Event tail outside scene')
                records.append(dict(id=eid,parent=parent,actor=aid,rule=rule,atFrame=t,intensity=strength,position=[x+dx,y+dy],actorPosition=[x,y],attachment=a))
            if action['primary'] is not None:event(parent+'/primary',action['primary'],at,intensity)
            for rule in rules:
                if rule['action']!=kind or rule['phase'] not in ('*',phase):continue
                rng=random.Random(seed(s,parent,rule['id']))
                if rng.random()>=rule['probability']:continue
                delay=frames(rng.uniform(*rule['delay']))
                v=max(.01,min(1,(1-rule['correlation'])*.5+rule['correlation']*intensity+rng.uniform(-rule['jitter'],rule['jitter'])))
                event(parent+'/'+rule['id'],rule['attachment'],at+delay,v,rule['id'])
    records.sort(key=lambda r:(r['atFrame'],r['id']));actions.sort(key=lambda r:(r['atFrame'],r['id']))
    require(0<len(records)<=2048,'Invalid global event count')
    return dict(frames=limit,actions=actions,events=records)
class Selection:
    def __init__(self,pack,previous):self.pack=pack;self.previous=previous
    def contacts(self,*args):
        bank=self.pack.contacts(*args)
        return [e for e in bank if e['id']!=self.previous] or bank
def acoustic_layers(pack,config,graph):
    previous={};result=[];context=config['context']
    for e in graph['events']:
        a=e['attachment'];id=e['id'];x,y=e['position']
        selector=(e['actor'],e['rule'],a['material'],a['interaction'],a['semantic']['role'])
        keyseed=seed(config['seed'],id)
        request=dict(version=1,kind='acoustic',duration=max(1.2,a['duration']+.3),seed=keyseed,sources=[dict(id='attached',x=x,y=y,gain=a['gain'])],events=[dict(source='attached',at=0,duration=a['duration'],material=a['material'],interaction=a['interaction'],semantic=a['semantic'],intensity=e['intensity'],variation=a['variation'])],context=context)
        _,_,layers,entries,receipts=acoustic(Selection(pack,previous.get(selector)),request,**({'max_contact':8,'preserve_gesture':True} if a.get('playback')=='gesture' else {}))
        take=receipts[0]['take'];previous[selector]=take
        layer=layers[0];layer['id']='event-'+str(len(result));layer['at']=0
        e.update(take=take,pan=layer['pan'],gain=layer['gain'],cutoff=receipts[0]['cutoff'],stem=a['stem'],seed=keyseed)
        result.append(dict(atFrame=e['atFrame'],stem=a['stem'],layer=layer,entry=entries[take]))
    return result
def partitions(items,window):
    width=frames(num(window,.25,10,'partition window'));groups={}
    for item in items:
        key=(item['stem'],item['atFrame']//width)
        if key not in groups:groups[key]=[]
        groups[key].append(item)
    result=[]
    for (stem,_),group in sorted(groups.items(),key=lambda p:(p[0][1],p[0][0])):
        for i in range(0,len(group),32):result.append((stem,group[i:i+32]))
    require(0<len(result)<=64,'Too many operations');return result
def manifest(dest,layers,entries,duration):
    put(dest/'manifest.json',dict(version=2,samples=list(entries.values()),jobs=[dict(name='global-operation',type='recipe',output='unused.wav',recipe=dict(version=1,intent='Global pre-authored operation',duration=duration,seed=0,peak=.82,layers=layers))]))
def operation_path(out,i):
    id='op-'+str(i);dest=out/'operations'/id;dest.mkdir();(dest/'derived').mkdir();return id,dest
def invoke(out,limit,ops):
    put(out/'plan.json',dict(frames=limit,operations=ops))
    subprocess.run(['node',str(HERE.parent/'sound-forge-composable'/'mix.mjs'),str(out)],check=True)
def build_acoustic(pack,config,out,window=4):
    graph=action_graph(config);items=acoustic_layers(pack,config,graph)
    out=pathlib.Path(out).resolve();require(not out.exists() and not out.is_relative_to(pack.root),'Invalid output')
    out.mkdir(parents=True);(out/'operations').mkdir()
    try:
        ops=[]
        for i,(stem,group) in enumerate(partitions(items,window)):
            id,dest=operation_path(out,i);start=min(e['atFrame'] for e in group)
            layers=[];entries={};end=start+frames(.08)
            for e in group:
                l=copy.deepcopy(e['layer']);l['at']=rnd(secs(e['atFrame']-start));entry=e['entry']
                if entry['id'] not in entries:shutil.copyfile(pack.sample_file(entry),dest/entry['path']);entries[entry['id']]=entry
                end=max(end,e['atFrame']+frames(l['duration'])+frames(l.get('delay',{}).get('seconds',0))+2)
                layers.append(l)
            require(end<=graph['frames'] and end-start<=12*SR,'Partition cannot hold tails')
            manifest(dest,layers,entries,secs(end-start))
            ops.append(dict(id=id,stem=stem,atFrame=start,gain=1))
        put(out/'global-actions.json',graph);put(out/'request.json',config);invoke(out,graph['frames'],ops)
    except Exception:shutil.rmtree(out);raise

class SafePiano(Pack):
    def __init__(self,root):
        super().__init__(root);self.cache={};self.decodes={}
    def decode_piano(self,z,rate):
        key=(z['id'],rate)
        if key not in self.cache:
            p=local(self.root,z['path'])
            r=subprocess.run(['sox','-V2','-R','-v','0.5',str(p),'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r',str(SR),'-','speed',str(rate),'rate',str(SR)],capture_output=True,check=True,timeout=90)
            warn=r.stderr.decode('utf8','replace');a=np.frombuffer(r.stdout,'<f4').astype(np.float64)
            peak=float(np.max(abs(a)));require(not re.search('clip',warn,re.I) and np.isfinite(a).all() and 0<peak<.98,'Unsafe piano decode')
            self.cache[key]=a;self.decodes[z['id']+':'+str(rate)]=dict(source=z['id'],rate=rate,preGain=.5,peak=peak,sha256=z['sha256'])
        return self.cache[key].copy()

def score_plan(score,performance):
    obj(score,['version','title','tempo','duration','notes','pedal','design'])
    require(type(score['version']) is int and score['version']==1 and type(score['title']) is str,'Invalid score')
    obj(performance,['version','notes']);require(type(performance['version']) is int and performance['version']==1,'Invalid performance')
    beat=60/num(score['tempo'],20,300,'tempo');limit=frames(num(score['duration'],.08,120,'duration'))
    pedals=[];last=-1
    for p in arr(score['pedal'],0,128,'global pedals'):
        arr(p,2,2,'pedal interval');a=frames(num(p[0],0,secs(limit)/beat,'pedal down')*beat);b=frames(num(p[1],p[0],secs(limit)/beat,'pedal up')*beat)
        require(b>a and a>=last,'Invalid global pedal intervals');pedals.append((a,b));last=b
    expressive={}
    for p in arr(performance['notes'],1,512,'performance notes'):
        obj(p,['id','velocity','articulation','timing','release'])
        id=ident(p['id']);require(id not in expressive,'Duplicate performance note')
        integer(p['velocity'],1,127,'velocity');num(p['articulation'],.1,1.5,'articulation');num(p['timing'],-.15,.15,'microtiming');num(p['release'],.02,1.5,'release');expressive[id]=p
    notes=[];seen=set()
    for n in arr(score['notes'],1,512,'global notes'):
        obj(n,['id','midi','beat','duration','voice'])
        id=ident(n['id']);require(id not in seen and id in expressive,'Missing or duplicate note');seen.add(id)
        voice=ident(n['voice']);p=expressive[id];m=integer(n['midi'],0,127,'pitch')
        at=frames(num(n['beat'],0,secs(limit)/beat,'beat')*beat+p['timing']);require(at>=0,'Note before score')
        off=at+frames(num(n['duration'],.02,16,'notated duration')*p['articulation']*beat)
        pedaloff=max([off]+[b for a,b in pedals if a<=off<b])
        end=pedaloff+frames(p['release']);require(end<=limit and end-at<=12*SR,'Note tail outside score or exceeds qualified voice duration')
        notes.append(dict(id=id,midi=m,voice=voice,stem=voice,atFrame=at,keyOffFrame=off,pedalOffFrame=pedaloff,endFrame=end,velocity=p['velocity'],release=p['release'],articulation=p['articulation'],notatedBeat=n['beat'],timing=p['timing']))
    require(seen==set(expressive),'Unused performance directives')
    notes.sort(key=lambda n:(n['atFrame'],n['id']))
    return dict(frames=limit,pedalFrames=pedals,notes=notes,tempo=score['tempo'])
def build_piano(pack,score,performance,out,window=5):
    plan=score_plan(score,performance);out=pathlib.Path(out).resolve();require(not out.exists() and not out.is_relative_to(pack.root),'Invalid output')
    out.mkdir(parents=True);(out/'operations').mkdir()
    try:
        ops=[];beat=60/plan['tempo'];realized=[]
        for i,(stem,group) in enumerate(partitions(plan['notes'],window)):
            id,dest=operation_path(out,i);start=min(n['atFrame'] for n in group);end=max(n['endFrame'] for n in group)+2;end=max(end,start+frames(.08))
            require(end<=plan['frames'] and end-start<=12*SR,'Piano partition cannot hold tails')
            req=dict(version=1,kind='piano',duration=secs(end-start),seed=0,tempo=plan['tempo'],pedal=[],notes=[dict(midi=n['midi'],beat=secs(n['atFrame']-start)/beat,duration=secs(n['pedalOffFrame']-n['atFrame'])/beat,velocity=n['velocity'],articulation=1,release=n['release']) for n in group])
            _,_,layers,entries,receipts=piano(pack,req,dest)
            for n,l,r in zip(group,layers,receipts):
                l['id']='note-'+n['id'];realized.append(dict(id=n['id'],source=r['source'],root=r['root'],layer=r['layer'],atFrame=n['atFrame'],effectiveFrames=frames(l['duration']),scheduledEndFrame=n['endFrame'],finiteDecayEndedEarly=frames(l['duration'])+n['atFrame']<n['endFrame']-2))
            manifest(dest,layers,entries,req['duration']);ops.append(dict(id=id,stem=stem,atFrame=start,gain=1))
        put(out/'global-score.json',plan);put(out/'realized-notes.json',sorted(realized,key=lambda n:n['id']));put(out/'score.json',score);put(out/'performance.json',performance);put(out/'safe-decodes.json',list(pack.decodes.values()));invoke(out,plan['frames'],ops)
    except Exception:shutil.rmtree(out);raise

if __name__=='__main__':
    if len(sys.argv)!=8:raise SystemExit('Usage: global_author.py LOCK LOCK_SHA ARCHIVES NEW_PACK REQUEST_OR_SCORE PERFORMANCE_OR_DASH NEW_OUTPUT')
    lock,digest,archives,root,request,perf,out=sys.argv[1:]
    require(pathlib.Path(request).stat().st_size<=512*1024 and (perf=='-' or pathlib.Path(perf).stat().st_size<=512*1024),'Input too large')
    pack=UniversalPack(lock,digest,archives,root)
    if perf=='-':build_acoustic(pack,load(pathlib.Path(request)),out)
    else:build_piano(SafePiano(pack.archives['practical']),load(pathlib.Path(request)),load(pathlib.Path(perf)),out)
