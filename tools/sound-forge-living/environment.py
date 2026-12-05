"""Persistent, scene-independent environmental sources on the existing timeline compositor.

Recorded slices and explicitly procedural stochastic layers are globally scheduled.
No repeated PCM loop is required; overlap gains and positions are authored before
local action partitioning. Fixed spatial coefficients per overlapping slice are
a bounded approximation, not a continuous acoustic propagation solver.
"""
import copy,math,pathlib,random,shutil
import numpy as np
from global_author import frames,secs,SR,seed,require,put,sha,rnd,manifest,operation_path,partitions,action_graph,acoustic_layers
from source_pack import ident
from author import obj,arr,num,integer
def spatial(points,t):
    for a,b in zip(points,points[1:]):
        if a[0]<=t<=b[0]:
            k=(t-a[0])/(b[0]-a[0]);return [a[i]+(b[i]-a[i])*k for i in range(1,5)]
    return points[-1][1:]
def position(x,y):
    distance=math.hypot(x,y);return x/max(1,distance),1/(1+.20*distance)
def schedule(config,duration,sceneSeed,bank):
    require(config['version']==1,'Environment version')
    obj(config,['version','layers','emitters']);N=frames(duration);ids=set();result=[]
    for s in arr(config['layers'],1,12,'background layers'):
        obj(s,['id','stem','kind','segment','overlap','variation','trajectory'],['source','region','band'])
        id=ident(s['id']);ident(s['stem']);require(id not in ids,'Duplicate environment ID');ids.add(id)
        width=frames(num(s['segment'],.6,11.8,'segment'));overlap=frames(num(s['overlap'],.1,secs(width)*.45,'overlap'))
        num(s['variation'],0,.3,'variation');points=s['trajectory'];arr(points,2,128,'spatial trajectory')
        require(points[0][0]==0 and points[-1][0]==duration,'Trajectory coverage')
        last=-1
        for row in points:
            arr(row,5,5,'trajectory row');require(num(row[0],0,duration,'time')>last,'Trajectory order');last=row[0]
            num(row[1],-90,90,'x');num(row[2],-90,90,'y');num(row[3],.001,1,'gain');num(row[4],100,16000,'cutoff')
        require(s['kind'] in ('recorded','noise'),'Unknown environment source')
        if s['kind']=='recorded':
            require(s['source'] in bank,'Unknown source');lo,hi=s['region'];require(0<=lo<hi<=bank[s['source']]['seconds'] and frames(hi-lo)>=min(width,N),'Invalid recorded region')
        else:
            lo,hi=s['band'];require(10<=lo<hi<=18000,'Invalid noise band')
        start=0;i=0;prev=None
        while start<N:
            end=min(start+width,N);length=end-start;last=end==N
            rng=random.Random(seed(sceneSeed,id,str(i)));x,y,g,cut=spatial(points,secs((start+end)/2))
            pan,atten=position(x,y);gain=g*atten*rng.uniform(1-s['variation'],1+s['variation'])
            fadeIn=overlap if i else min(frames(.22),length//4);fadeOut=min(frames(.45),length//4) if last else overlap
            require(fadeIn+fadeOut<length,'Crossfade too long')
            r=dict(id=id+'-'+str(i),sourceId=id,stem=s['stem'],kind=s['kind'],atFrame=start,endFrame=end,fadeInFrames=fadeIn,fadeOutFrames=fadeOut,seed=seed(sceneSeed,id,str(i)),position=[x,y],gain=gain,pan=pan,cutoff=cut)
            if s['kind']=='recorded':
                low=frames(s['region'][0]);high=frames(s['region'][1])-length;require(high>=low,'Recorded slice too short')
                offset=rng.randint(low,high)
                if prev is not None and abs(offset-prev)<frames(.35) and high-low>frames(.7):offset=low if abs(low-prev)>abs(high-prev) else high
                r.update(source=s['source'],offsetFrame=offset);prev=offset
            else:r['band']=s['band']
            result.append(r)
            if last:break
            start=end-overlap;i+=1
    for s in arr(config['emitters'],0,32,'independent emitters'):
        obj(s,['id','stem','source','at','region','position','gain','cutoff','fadeIn','fadeOut'])
        id=ident(s['id']);ident(s['stem']);require(id not in ids,'Duplicate source');ids.add(id)
        require(s['source'] in bank,'Unknown source');lo,hi=s['region'];require(0<=lo<hi<=bank[s['source']]['seconds'] and hi-lo<=11.8,'Emitter range')
        start=frames(num(s['at'],0,duration,'emitter start'));length=frames(hi)-frames(lo);end=start+length;require(end<=N,'Emitter tail')
        x,y=s['position'];num(x,-90,90,'x');num(y,-90,90,'y');pan,atten=position(x,y)
        a=frames(num(s['fadeIn'],.005,secs(length)*.4,'fade in'));b=frames(num(s['fadeOut'],.005,secs(length)*.4,'fade out'))
        result.append(dict(id=id,sourceId=id,stem=s['stem'],kind='recorded',source=s['source'],offsetFrame=frames(lo),atFrame=start,endFrame=end,fadeInFrames=a,fadeOutFrames=b,seed=seed(sceneSeed,id),position=[x,y],gain=num(s['gain'],.001,1,'gain')*atten,pan=pan,cutoff=num(s['cutoff'],100,16000,'cutoff'),independentEmitter=True))
    require(len(result)<=48,'Environment operation budget')
    return sorted(result,key=lambda r:(r['atFrame'],r['id']))
def append_environment(out,ops,plan,bank):
    for r in plan:
        id,dest=operation_path(out,len(ops));length=secs(r['endFrame']-r['atFrame']);a=secs(r['fadeInFrames']);b=secs(r['fadeOutFrames'])
        layer=dict(id=r['id'],at=0,duration=length,gain=r['gain'],pan=r['pan'],envelope=[[0,0],[a,1],[length-b,1],[length,0]],filter=[35,r['cutoff']]);entries={}
        if r['kind']=='recorded':
            source=bank[r['source']];e=source['entry'];target=dest/e['path'];shutil.copyfile(source['file'],target);require(sha(target)==e['sha256'],'Derived environmental source changed')
            entries[e['id']]=e;layer.update(type='sample',source=e['id'],offset=secs(r['offsetFrame']))
        else:layer.update(type='noise',band=r['band'])
        manifest(dest,[layer],entries,length);path=dest/'manifest.json';from global_author import load
        m=load(path);m['jobs'][0]['recipe']['seed']=r['seed'];put(path,m)
        ops.append(dict(id=id,stem=r['stem'],atFrame=r['atFrame'],gain=1))
def build_scene(pack,scene,bank,out,window=4):
    import subprocess
    from global_author import HERE
    action={k:v for k,v in scene.items() if k in ('version','duration','seed','context','actors')}
    graph=action_graph(action);items=acoustic_layers(pack,action,graph)
    plan=schedule(scene['environment'],scene['duration'],scene['seed'],bank)
    out.mkdir();(out/'operations').mkdir();ops=[]
    for stem,group in partitions(items,window):
        id,dest=operation_path(out,len(ops));start=min(e['atFrame'] for e in group);end=start+frames(.08);layers=[];entries={}
        for e in group:
            l=copy.deepcopy(e['layer']);l['at']=rnd(secs(e['atFrame']-start));entry=e['entry']
            if entry['id'] not in entries:shutil.copyfile(pack.sample_file(entry),dest/entry['path']);entries[entry['id']]=entry
            end=max(end,e['atFrame']+frames(l['duration'])+frames(l.get('delay',{}).get('seconds',0))+2);layers.append(l)
        require(end<=graph['frames'] and end-start<=12*SR,'Local action tail')
        manifest(dest,layers,entries,secs(end-start));ops.append(dict(id=id,stem=stem,atFrame=start,gain=1))
    append_environment(out,ops,plan,bank)
    require(len(ops)<=64,'Combined operation budget')
    put(out/'global-actions.json',graph);put(out/'environment-plan.json',plan);put(out/'request.json',scene);put(out/'plan.json',dict(frames=graph['frames'],operations=ops))
    subprocess.run(['node',str(HERE.parent/'sound-forge-composable'/'mix.mjs'),str(out),'--allow-synthesis'],check=True)
