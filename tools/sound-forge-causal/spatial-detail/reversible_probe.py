"""Reversible detail experiment; baseline probe.py remains unchanged."""
import argparse
import json
from pathlib import Path

LEVELS = ('Far', 'Mid', 'Near')


def validate(c):
    assert 0 < c['nearEnter'] < c['nearExit'] < c['midEnter'] < c['midExit']
    assert type(c['fadeTicks']) is int and c['fadeTicks'] > 0
    assert type(c['ticks']) is int and c['ticks'] > 0 and c['tickMs'] > 0
    ids = [g['id'] for g in c['groups']]
    assert len(ids) == len(set(ids)) and all(ids)
    costs = c['costs']
    assert len(costs) == 3 and all(type(x) is int for x in costs) and 0 < costs[0] < costs[1] < costs[2]
    assert len(ids)*costs[0] <= c['steadyBudget'] and c['steadyBudget']+costs[1] <= c['hardBudget']
    for g in c['groups']:
        pts = g['points']
        assert pts[0][0] == 0 and pts[-1][0] == c['ticks']-1
        assert all(type(t) is int and type(d) is int and d >= 0 for t,d in pts)
        assert all(a[0] < b[0] for a,b in zip(pts,pts[1:]))
        assert all(0 <= a < b <= c['ticks'] for a,b in g['present'])
        assert all(b <= x for (_,b),(x,_) in zip(g['present'],g['present'][1:]))


def distance(g, t):
    for (a,x),(b,y) in zip(g['points'],g['points'][1:]):
        if a <= t <= b:
            return (x*(b-t)+y*(t-a))//(b-a)
    raise AssertionError('tick outside trajectory')


def requested(c, old, d):
    # Separate distance state from budget decisions; equality crosses the threshold.
    if old == 2:
        return 2 if d < c['nearExit'] else (0 if d >= c['midExit'] else 1)
    if old == 1:
        return 2 if d <= c['nearEnter'] else (0 if d >= c['midExit'] else 1)
    return 2 if d <= c['nearEnter'] else (1 if d <= c['midEnter'] else 0)


def simulate(c):
    validate(c)
    n, costs = c['fadeTicks'], c['costs']
    states, trace, events = {}, [], []
    def event(t, ident, kind, **fields):
        events.append(dict(tick=t, group=ident, kind=kind, **fields))
    for t in range(c['ticks']):
        live = {g['id']: distance(g,t) for g in c['groups'] if any(a<=t<b for a,b in g['present'])}
        absent = (len(c['groups'])-len(live))*costs[0]  # capacity only, no absent group state
        for ident in sorted(set(states)-set(live)):
            event(t,ident,'remove',interrupted=states[ident]['fade'] is not None)
            del states[ident]
        for ident in sorted(live):
            if ident not in states:
                states[ident] = dict(level=0, request=0, fade=None)
                event(t,ident,'spawn',level='Far')
            s = states[ident]
            f = s['fade']
            if f and f['offset']+t-f['start'] == n:
                s['level'] = f['to']; s['fade'] = None
                event(t,ident,'finish',level=LEVELS[s['level']])
            q = requested(c,s['request'],live[ident])
            if q != s['request']:
                event(t,ident,'request',fromLevel=LEVELS[s['request']],toLevel=LEVELS[q])
            s['request'] = q
        # Tier priority, then stable group ID; reserve Far capacity for each absent slot.
        remaining = c['steadyBudget']-absent-len(live)*costs[0]
        targets = {}
        for ident in sorted(live,key=lambda i:(-states[i]['request'],i)):
            q = states[ident]['request']
            target = max(k for k in range(q+1) if costs[k]-costs[0]<=remaining)
            targets[ident] = target; remaining -= costs[target]-costs[0]
        # Only the budget-assigned source endpoint can reverse an active fade.
        # The instantaneous vector is evaluated first, then the endpoints swap.
        for ident in sorted(live):
            s = states[ident]; f = s['fade']; old = s['level']
            if f and targets[ident] == old:
                progress = f['offset']+t-f['start']; new = f['to']
                assert 0 < progress < n
                before = [0,0,0]; before[old] = n-progress; before[new] = progress
                s['level'] = new
                s['fade'] = dict(start=t,to=old,offset=n-progress)
                after = [0,0,0]; after[new] = progress; after[old] = n-progress
                assert before == after
                event(t,ident,'reverse',fromLevel=LEVELS[new],toLevel=LEVELS[old],
                      weightsBefore=before,weightsAfter=after,remainingTicks=progress)
        # Serialize transitions; third-level requests wait, downgrade before upgrade.
        if not any(s['fade'] for s in states.values()):
            mismatches = sorted((i for i in live if targets[i]!=states[i]['level']),
                                key=lambda i:(targets[i]>states[i]['level'],-targets[i],i))
            for ident in mismatches:
                s = states[ident]; old,new = s['level'],targets[ident]
                current = absent+sum(costs[x['level']] for x in states.values())
                if current-costs[old]+costs[new] > c['steadyBudget']:
                    continue
                assert current+costs[new] <= c['hardBudget']
                s['fade'] = dict(start=t,to=new,offset=0)
                event(t,ident,'start',fromLevel=LEVELS[old],toLevel=LEVELS[new])
                break
        rows = []
        for ident in sorted(live):
            s = states[ident]; f = s['fade']; old = s['level']
            weights = [0,0,0]; weights[old] = n
            reserved = costs[old]; goal = old
            if f:
                elapsed = f['offset']+t-f['start']; goal = f['to']
                weights[old] -= elapsed; weights[goal] = elapsed
                reserved += costs[goal]  # both representations even at zero initial weight
            rows.append(dict(id=ident,distanceDm=live[ident],requested=LEVELS[s['request']],target=LEVELS[targets[ident]],current=LEVELS[old],destination=LEVELS[goal],fadeStart=f['start'] if f else None,fadeProgress=elapsed if f else None,weights=weights,reserved=reserved))
        trace.append(dict(tick=t,groups=rows,absentReserve=absent,allocated=absent+sum(r['reserved'] for r in rows)))
    return dict(levelOrder=LEVELS,weightDenominator=n,tickMs=c['tickMs'],events=events,ticks=trace)


def main():
    p = argparse.ArgumentParser(); p.add_argument('scenario',type=Path); p.add_argument('output',type=Path); a=p.parse_args()
    result = simulate(json.loads(a.scenario.read_text()))
    a.output.write_text(json.dumps(result,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n')


if __name__ == '__main__':
    main()
