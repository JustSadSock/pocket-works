"""Validate caller-defined phrase and turn ownership without changing the audio engine."""
from global_author import require
def validate(score,plan):
    require(plan['version']==1,'Interaction version')
    total=score['bars']*score['meter'];last=0;report=[]
    for p in plan['phrases']:
        require(p['start']==last and p['start']<p['end']<=total,'Phrase coverage')
        last=p['end'];turns=p.get('turns',[dict(start=p['start'],end=p['end'],lead=p['lead'])]);cursor=p['start']
        for t in turns:
            require(t['start']==cursor and t['start']<t['end']<=p['end'],'Turn coverage');cursor=t['end']
            notes=[n for n in score['notes'] if t['start']<=n['beat']<t['end']]
            leads=[n for n in notes if n['role'].endswith('Lead')]
            require(bool(leads) and {n['part'] for n in leads}=={t['lead']},'Lead ownership: '+p['id'])
            replies=[n for n in notes if n['role'].endswith('Reply')]
            if 'reply' in t:require(bool(replies) and {n['part'] for n in replies}=={t['reply']} and t['reply']!=t['lead'],'Response ownership')
            other=[n for n in notes if n['part']!=t['lead']]
            require(bool(other),'Missing partner')
            coincident=sum(any(abs(n['beat']-q['beat'])<1e-9 for q in leads) for n in other)
            report.append(dict(phrase=p['id'],start=t['start'],end=t['end'],lead=t['lead'],leadNotes=len(leads),partnerNotes=len(other),replyNotes=len(replies),partnerCoincident=coincident))
        require(cursor==p['end'],'Incomplete turns')
    require(last==total and {x['lead'] for x in report}=={'guitar','piano'},'Missing lead transfer')
    return report
