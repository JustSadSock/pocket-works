"""Agent-authored motif transformation into the existing shared language score.
No harmonic generation or rendering backend; explicit notes, harmony and roles are caller-owned.
"""
import copy,math,re
def need(ok,msg):
    if not ok: raise ValueError(msg)
def degree(tonic,scale,d):
    o,i=divmod(d,len(scale));return tonic+12*o+scale[i]
def compile_composition(s,cap):
    need(s['version']==1,'Version')
    bpm=s['tempo'];meter=s['meter'];bars=s['bars'];beats=meter['beats'];end=bars*beats
    need(20<=bpm<=200 and 1<=beats<=16 and 1<=bars<=128,'Score bounds')
    scale=s['scale'];need(scale[0]==0 and sorted(set(scale))==scale and all(type(x)==int and 0<=x<12 for x in scale),'Scale')
    harmony=s['harmony'];need(len(harmony)==bars and all(c['degrees'] for c in harmony),'Harmony coverage')
    notes=[];ids=set();joint={};lineage=[]
    model=copy.deepcopy(s['language']);model['meter']=meter
    def emit(id,part,role,b,d,hold,accent,expression,technique=1,preferred=None,group=None):
        need(re.fullmatch(r'[a-z][a-z0-9-]{0,47}',id) and id not in ids,'Note identity')
        need(all(math.isfinite(x) for x in (b,hold,accent,expression)) and 0<=b<end and 0<hold<=end-b+1e-8 and .1<=accent<=2 and abs(expression)<=50,'Note bounds '+id)
        need(role in model['roles'],'Unknown role')
        midi=degree(s['tonicMidi'],scale,d);c=harmony[int(b/beats)]
        row=dict(id=id,part=part,role=role,beat=round(b,6),duration=round(hold,6),midi=midi,accent=accent,expressionMs=expression,harmony=c['symbol'],harmonyRole='chord-tone' if midi%12 in {degree(s['tonicMidi'],scale,x)%12 for x in c['degrees']} else 'non-chord-tone')
        if part=='guitar':
            options=cap['guitar'].get(str(midi),{}).get(str(technique),[])
            need(bool(options),'No admitted string '+id+' MIDI '+str(midi));row.update(string=preferred if preferred in options else sorted(options)[0],technique=technique)
        else:need(part=='piano' and cap['piano'][0]<=midi<=cap['piano'][1],'Unsupported instrument/pitch '+id)
        ids.add(id);notes.append(row)
        if group:joint.setdefault(group,[]).append(row)
    for i in s['instances']:
        m=s['motifs'][i['motif']];span=m['span'];r=i.get('rhythmScale',1);ds=i.get('durationScale',1);inv=i.get('invert');tr=i.get('transpose',0);disp=i.get('displacement',0)
        need(.25<=r<=4 and .25<=ds<=2 and abs(disp)<=1 and type(tr)==int and (inv is None or type(inv)==int),'Transform bounds')
        for j,n in enumerate(m['notes']):
            at,dur,d=n[:3];need(0<=at and dur>0 and at+dur<=span+1e-8,'Motif overrun')
            if i.get('retrograde'):at=span-at-dur
            if inv is not None:d=2*inv-d
            emit(i['id']+'-n'+str(j+1),i['part'],i['role'],i['start']+disp+at*r,d+tr,dur*ds,n[3]*i.get('accentScale',1),i.get('expressionMs',0),i.get('technique',1),i.get('preferredString'),i.get('joint'))
        lineage.append(dict(instance=i,motif=i['motif'],noteCount=len(m['notes'])))
    for p in s.get('patterns',[]):
        need(0<=p['fromBar']<p['toBar']<=bars,'Pattern range')
        for b in range(p['fromBar'],p['toBar']):
            for j,(at,index,dur,accent) in enumerate(p['events']):
                need(0<=at<beats and at+dur<=beats+1e-8 and 0<=index<len(harmony[b]['degrees']),'Pattern bounds')
                emit(p['id']+'-b'+str(b)+'n'+str(j),p['part'],p['role'],b*beats+at,harmony[b]['degrees'][index]+p.get('transpose',0),dur,accent,0,p.get('technique',1),p.get('preferredString'))
    model['jointAttacks']=[]
    for id,rows in sorted(joint.items()):
        need(len(rows)>=2 and len({n['beat'] for n in rows})==1 and all(n['expressionMs']==0 for n in rows),'Invalid joint group')
        model['jointAttacks'].append(dict(id=id,notes=[n['id'] for n in rows],offsetMs=0))
    pp=model['phrases'];need(pp[0]['start']==0 and pp[-1]['end']==end and all(p['start']<p['end'] for p in pp) and all(a['end']==b['start'] for a,b in zip(pp,pp[1:])),'Phrase coverage')
    duration=s['duration'];need(end*60/bpm+model['leadIn']+.2<=duration<=120,'Score tail')
    score=dict(version=1,id=s['id'],title=s['title'],genre=s['genre'],mood=s['mood'],bpm=bpm,meter=beats,bars=bars,duration=duration,design=s['design'],notes=sorted(notes,key=lambda n:(n['beat'],n['id'])))
    return score,model,dict(instances=lineage,noteCount=len(notes),jointGroups=len(joint),musicalSeconds=end*60/bpm)
def capabilities(g):
    out={}
    for (m,string,t),z in g.zones.items():
        out.setdefault(str(m),{}).setdefault(str(t),[]).append(string)
    return dict(piano=[49,77],guitar=out)
