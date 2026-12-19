"""Shared score-to-performance map. No synthesis or playback backend."""
import math
from global_author import SR,frames,require
def finite(v,lo,hi,label):
    require(type(v) in (int,float) and math.isfinite(v) and lo<=v<=hi,'Invalid '+label)
    return float(v)
def meter_warp(m):
    """Continuous score-to-groove warp. No snapping; unequal subdivisions can be authored."""
    sub=m['subdivision'];require(type(sub) is int and 1<=sub<=16,'Subdivision count')
    if 'weights' in m:
        weights=m['weights'];require(len(weights)==sub,'Subdivision weights')
        weights=[finite(w,.025,16,'subdivision weight') for w in weights]
        total=sum(weights);weights=[w/total for w in weights]
    elif sub==2:
        swing=finite(m['swing'],.5,.75,'swing');weights=[swing,1-swing]
        # Keep prior eighth-note arithmetic byte-for-byte compatible.
        def warp(b):
            whole=math.floor(b);f=b-whole
            return whole+(2*swing*f if f<=.5 else swing+2*(1-swing)*(f-.5))
        return warp
    else:
        require(m.get('swing',.5)==.5,'Use explicit weights for non-binary groove')
        weights=[1/sub]*sub
    def warp(b):
        whole=math.floor(b);f=(b-whole)*sub;i=min(sub-1,math.floor(f))
        return whole+sum(weights[:i])+weights[i]*(f-i)
    return warp
def compile_language(score,model):
    m=model['meter'];beats=m['beats'];sub=m['subdivision'];warp=meter_warp(m)
    require(type(beats) is int and 1<=beats<=16 and beats==score['meter'],'Unsupported meter')
    require(len(m['accents'])==beats and len(m['subdivisionAccents'])==sub,'Accent map')
    require(0<=model['leadIn']<=.5 and 20<=score['bpm']<=300,'Time bounds')
    unit=60/score['bpm'];ids={n['id']:n for n in score['notes']};require(len(ids)==len(score['notes']),'Duplicate notes')
    groups={}
    for g in model['jointAttacks']:
        require(len(g['notes'])>=2 and len(set(g['notes']))==len(g['notes']) and abs(g['offsetMs'])<=50,'Invalid joint attack')
        first=ids[g['notes'][0]]['beat']
        for id in g['notes']:
            require(id not in groups and ids[id]['beat']==first,'Conflicting joint attack')
            groups[id]=g
    def phrase(b):
        pp=[p for p in model['phrases'] if p['start']<=b<p['end']]
        require(len(pp)==1,'Phrase coverage');p=pp[0];f=(b-p['start'])/(p['end']-p['start'])
        return p,p['dynamic'][0]*(1-f)+p['dynamic'][1]*f,p['timingMs'][0]*(1-f)+p['timingMs'][1]*f
    output=[]
    for n in score['notes']:
        b=n['beat'];require(0<=b<score['bars']*beats and n['duration']>0,'Invalid score note')
        r=model['roles'][n['role']];p,dyn,phr=phrase(b);g=groups.get(n['id']);expression=n.get('expressionMs',0)
        # Role-specific phrase dynamics and balance are optional, independent of common rubato.
        f=(b-p['start'])/(p['end']-p['start']);rp=p.get('roles',{}).get(n['role'],{})
        def role_curve(key):
            a,c=rp.get(key,[1,1]);return finite(a,.1,2,key)*(1-f)+finite(c,.1,2,key)*f
        roleGain=role_curve('gain') if 'gain' in rp else 1
        if 'dynamic' in rp:dyn*=role_curve('dynamic')
        require(abs(expression)<=50 and abs(r['offsetMs'])<=50,'Expression bounds')
        require(not g or expression==0,'Joint attack cannot have individual deviation')
        offset=g['offsetMs'] if g else r['offsetMs']+expression
        target=frames(model['leadIn']+warp(b)*unit+(phr+offset)/1000)
        acc=m['accents'][math.floor(b)%beats]*m['subdivisionAccents'][min(sub-1,int((b%1)*sub))]*n.get('accent',1)
        velocity=max(1,min(127,round(r['velocity']*dyn*acc)))
        hold=frames((warp(b+n['duration'])-warp(b))*unit*r['articulation'])
        require(hold>frames(.025),'Note too short')
        output.append(dict(n,stem=n['part'],phrase=p['id'],targetFrame=target,gridFrame=frames(model['leadIn']+b*unit),grooveFrame=frames(model['leadIn']+warp(b)*unit),joint=g['id'] if g else None,velocity=velocity,holdFrames=hold,release=r['release'],gain=r['gain']*roleGain,pan=r['pan']))
    return sorted(output,key=lambda n:(n['targetFrame'],n['id']))
