"""Shared score-to-performance map. No synthesis or playback backend."""
import math
from global_author import SR,frames,require
def compile_language(score,model):
    m=model['meter'];beats=m['beats'];sub=m['subdivision'];swing=m['swing']
    require(beats==score['meter'] and sub==2 and .5<=swing<=.75,'Unsupported meter/subdivision')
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
    def warp(b):
        whole=math.floor(b);f=b-whole
        return whole+(2*swing*f if f<=.5 else swing+2*(1-swing)*(f-.5))
    def phrase(b):
        pp=[p for p in model['phrases'] if p['start']<=b<p['end']]
        require(len(pp)==1,'Phrase coverage');p=pp[0];f=(b-p['start'])/(p['end']-p['start'])
        return p,p['dynamic'][0]*(1-f)+p['dynamic'][1]*f,p['timingMs'][0]*(1-f)+p['timingMs'][1]*f
    output=[]
    for n in score['notes']:
        b=n['beat'];require(0<=b<score['bars']*beats and n['duration']>0,'Invalid score note')
        r=model['roles'][n['role']];p,dyn,phr=phrase(b);g=groups.get(n['id']);expression=n.get('expressionMs',0)
        require(abs(expression)<=50 and abs(r['offsetMs'])<=50,'Expression bounds')
        require(not g or expression==0,'Joint attack cannot have individual deviation')
        offset=g['offsetMs'] if g else r['offsetMs']+expression
        target=frames(model['leadIn']+warp(b)*unit+(phr+offset)/1000)
        acc=m['accents'][math.floor(b)%beats]*m['subdivisionAccents'][int((b%1)>=.5)]*n.get('accent',1)
        velocity=max(1,min(127,round(r['velocity']*dyn*acc)))
        hold=frames((warp(b+n['duration'])-warp(b))*unit*r['articulation'])
        require(hold>frames(.025),'Note too short')
        output.append(dict(n,stem=n['part'],phrase=p['id'],targetFrame=target,gridFrame=frames(model['leadIn']+b*unit),grooveFrame=frames(model['leadIn']+warp(b)*unit),joint=g['id'] if g else None,velocity=velocity,holdFrames=hold,release=r['release'],gain=r['gain'],pan=r['pan']))
    return sorted(output,key=lambda n:(n['targetFrame'],n['id']))
