"""Regression and independent ledger checks for the reversible candidate."""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from pathlib import Path
import probe
import reversible_probe as candidate

HERE = Path(__file__).resolve().parent
C = json.loads((HERE/'scenario.json').read_text())
S = json.loads((HERE/'reversal-scenario.json').read_text())


def row(r, t, ident):
    return next(x for x in r['ticks'][t]['groups'] if x['id']==ident)


def run(c):
    return probe.simulate(c), candidate.simulate(c)


class ReversalTests(unittest.TestCase):
    def test_baseline_regression(self):
        subprocess.run([sys.executable,str(HERE/'test_probe.py')],check=True)

    def test_original_timing(self):
        b,r=run(C)
        self.assertEqual(row(b,146,'A')['weights'],[0,5,0])
        self.assertEqual(row(b,150,'A')['weights'],[4,1,0])
        self.assertEqual(row(b,151,'A')['weights'],[5,0,0])
        # Earlier B reversal shifts the serialized schedule by one tick.
        self.assertEqual(row(r,142,'A')['fadeStart'],142)
        self.assertEqual(row(r,143,'A')['weights'],[4,1,0])
        self.assertEqual(row(r,144,'A')['weights'],[5,0,0])
        self.assertIsNone(row(r,144,'A')['fadeStart'])
        self.assertTrue(all(row(r,t,'A')['weights']==[5,0,0] for t in range(145,152)))
        self.assertLess(max(row(r,t,'A')['weights'][1] for t in range(141,152)),5)
        self.assertEqual([(e['group'],e['tick']) for e in r['events'] if e['kind']=='reverse'],[('B',112),('A',143)])
        # B's reversal is driven by the assigned budget target, not distance alone.
        self.assertEqual((row(r,112,'B')['requested'],row(r,112,'B')['target']),('Mid','Far'))

    def test_repeated_reversals_third_level_and_removal(self):
        b,r=run(S)
        events=r['events']; rev=[e for e in events if e['kind']=='reverse']
        self.assertEqual([(e['tick'],e['remainingTicks']) for e in rev],[(3,2),(4,4),(5,2)])
        self.assertEqual([e['weightsBefore'] for e in rev],[[3,2,0],[4,1,0],[3,2,0]])
        self.assertEqual(row(r,2,'A')['target'],'Near')
        self.assertEqual(row(r,2,'A')['destination'],'Mid')
        self.assertEqual(row(r,2,'A')['weights'],row(b,2,'A')['weights'])
        self.assertIn(dict(tick=6,group='A',kind='remove',interrupted=True),events)
        self.assertEqual(r['ticks'][5]['allocated']-r['ticks'][6]['allocated'],2)
        for t in range(6,9):
            self.assertNotIn('A',[x['id'] for x in r['ticks'][t]['groups']])
        self.assertFalse(any(e['group']=='A' and 6<e['tick']<9 for e in events))
        self.assertEqual(row(r,9,'A')['weights'],[5,0,0])
        self.assertEqual(row(r,9,'A')['fadeProgress'],0)
        self.assertEqual(row(r,9,'A')['destination'],'Near')
        self.assertEqual(row(r,20,'A')['weights'],[5,0,0])

    def test_all_ticks_and_unchanged_allocation(self):
        for c in (C,S):
            b,r=run(c); levels=r['levelOrder']; cost=dict(zip(levels,c['costs'])); n=c['fadeTicks']
            for t,(old,f) in enumerate(zip(b['ticks'],r['ticks'],strict=True)):
                expected={g['id'] for g in c['groups'] if any(a<=t<z for a,z in g['present'])}
                rows=f['groups']; ids=[x['id'] for x in rows]
                self.assertEqual(set(ids),expected); self.assertEqual(len(ids),len(expected))
                self.assertEqual([(x['id'],x['distanceDm'],x['requested'],x['target']) for x in rows],[(x['id'],x['distanceDm'],x['requested'],x['target']) for x in old['groups']])
                absent=(len(c['groups'])-len(expected))*cost['Far']
                self.assertEqual(f['absentReserve'],absent)
                self.assertLessEqual(sum(x['fadeStart'] is not None for x in rows),1)
                actual=steady=assigned=absent
                for x in rows:
                    w=x['weights']; a=levels.index(x['current']); z=levels.index(x['destination'])
                    self.assertTrue(all(type(v) is int and 0<=v<=n for v in w)); self.assertEqual(sum(w),n)
                    self.assertLessEqual(sum(v>0 for v in w),2)
                    reserve=sum(cost[k] for k in {x['current'],x['destination']})
                    self.assertEqual(x['reserved'],reserve); actual+=reserve; steady+=cost[x['destination']]; assigned+=cost[x['target']]
                    p=x['fadeProgress'] or 0; vector=[0,0,0]; vector[a]+=n-p; vector[z]+=p
                    self.assertEqual(vector,w)
                    if t and x['id'] in {y['id'] for y in r['ticks'][t-1]['groups']}:
                        prev=row(r,t-1,x['id'])['weights']
                        self.assertLessEqual(sum(abs(i-j) for i,j in zip(prev,w)),2)
                self.assertEqual(actual,f['allocated']); self.assertLessEqual(actual,c['hardBudget'])
                self.assertLessEqual(steady,c['steadyBudget']); self.assertLessEqual(assigned,c['steadyBudget'])

    def test_direction_change_is_same_instant_vector_and_speed(self):
        for c in (C,S):
            _,r=run(c); levels=r['levelOrder']; n=c['fadeTicks']
            for e in r['events']:
                if e['kind']!='reverse': continue
                t,i=e['tick'],e['group']; prev=row(r,t-1,i); now=row(r,t,i)
                forward=prev['weights'].copy(); forward[levels.index(prev['current'])]-=1; forward[levels.index(prev['destination'])]+=1
                self.assertEqual(forward,e['weightsBefore']); self.assertEqual(forward,e['weightsAfter']); self.assertEqual(forward,now['weights'])
                self.assertEqual((now['current'],now['destination']),(prev['destination'],prev['current']))
                self.assertEqual(now['destination'],now['target']); self.assertEqual(e['remainingTicks'],n-now['fadeProgress'])
                self.assertLess(e['remainingTicks'],n)

    def test_lifecycle(self):
        for c in (C,S):
            _,r=run(c); active={}; counts=Counter(); n=c['fadeTicks']
            for e in r['events']:
                i=e['group']; k=e['kind']; t=e['tick']; counts[k]+=1
                if k=='start':
                    self.assertFalse(active); active[i]=(t+n,e['toLevel'])
                elif k=='reverse':
                    self.assertIn(i,active); self.assertLess(t,active[i][0]); active[i]=(t+e['remainingTicks'],e['toLevel'])
                elif k=='finish': self.assertEqual(active.pop(i),(t,e['level']))
                elif k=='remove' and e['interrupted']: self.assertLess(t,active.pop(i)[0])
            self.assertFalse(active); self.assertEqual(counts['start'],counts['finish']+1)
            self.assertTrue(all(x['current']==x['target']=='Far' and x['fadeStart'] is None for x in r['ticks'][-1]['groups']))

    def test_independent_processes_and_permutation(self):
        with tempfile.TemporaryDirectory() as d:
            for filename,c in [('scenario.json',C),('reversal-scenario.json',S)]:
                paths=[Path(d)/x for x in ('a','b')]
                for p in paths: subprocess.run([sys.executable,str(HERE/'reversible_probe.py'),str(HERE/filename),str(p)],check=True)
                self.assertEqual(paths[0].read_bytes(),paths[1].read_bytes())
                rev=copy.deepcopy(c); rev['groups'].reverse()
                self.assertEqual(candidate.simulate(c),candidate.simulate(rev))


if __name__=='__main__':
    unittest.main(verbosity=2)
