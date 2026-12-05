"""Independent checks over the recorded policy decisions."""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from pathlib import Path
from probe import simulate, requested, LEVELS

HERE = Path(__file__).resolve().parent
C = json.loads((HERE/'scenario.json').read_text())
R = simulate(C)
ROWS = R['ticks']
EVENTS = R['events']


def row(t, ident):
    return next(r for r in ROWS[t]['groups'] if r['id']==ident)


class PolicyTests(unittest.TestCase):
    def test_independent_processes_and_order(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)
            for name in ('a','b'):
                subprocess.run([sys.executable,str(HERE/'probe.py'),str(HERE/'scenario.json'),str(p/name)],check=True)
            self.assertEqual((p/'a').read_bytes(),(p/'b').read_bytes())
        c = copy.deepcopy(C); c['groups'].reverse()
        self.assertEqual(simulate(c),R)

    def test_hysteresis_boundary_equality(self):
        for old,d,new in [(0,261,0),(0,260,1),(1,299,1),(1,300,0),(1,101,1),(1,100,2),(2,119,2),(2,120,1),(2,300,0),(0,100,2)]:
            self.assertEqual(requested(C,old,d),new)

    def test_deadband_oscillation(self):
        for ident,a,b,lo,hi,level in [('A',30,50,260,300,'Mid'),('A',75,95,100,120,'Near'),('B',75,95,260,300,'Mid')]:
            rs = [row(t,ident) for t in range(a,b+1)]
            self.assertTrue(all(lo<r['distanceDm']<hi for r in rs))
            self.assertTrue(min(r['distanceDm'] for r in rs)<(lo+hi)/2<max(r['distanceDm'] for r in rs))
            self.assertEqual({r['requested'] for r in rs},{level})
            self.assertEqual({r['current'] for r in rs},{level})
            self.assertTrue(all(r['fadeStart'] is None for r in rs))

    def test_every_tick_budget_and_identity(self):
        self.assertEqual(len(ROWS),200)
        costs=dict(zip(LEVELS,C['costs'])); denied=0
        for t,frame in enumerate(ROWS):
            self.assertEqual(frame['tick'],t)
            expected={g['id'] for g in C['groups'] if any(a<=t<b for a,b in g['present'])}
            groups=frame['groups']; ids=[r['id'] for r in groups]
            self.assertEqual(set(ids),expected); self.assertEqual(len(ids),len(expected))
            absent=(len(C['groups'])-len(expected))*costs['Far']
            self.assertEqual(frame['absentReserve'],absent)
            self.assertLessEqual(sum(r['fadeStart'] is not None for r in groups),1)
            allocated=absent; steady=absent; target=absent
            for r in groups:
                active={r['current'],r['destination']}
                reserve=sum(costs[k] for k in active)
                self.assertEqual(r['reserved'],reserve); allocated+=reserve
                steady+=costs[r['destination']]; target+=costs[r['target']]
                self.assertLessEqual(costs[r['target']],costs[r['requested']])
                denied+=r['target']!=r['requested']
            self.assertEqual(allocated,frame['allocated'])
            self.assertLessEqual(allocated,C['hardBudget'])
            self.assertLessEqual(steady,C['steadyBudget']); self.assertLessEqual(target,C['steadyBudget'])
        self.assertGreater(denied,0)
        self.assertEqual(max(f['allocated'] for f in ROWS),C['hardBudget'])

    def test_exact_weights_and_continuity(self):
        n=R['weightDenominator']
        for t,frame in enumerate(ROWS):
            for r in frame['groups']:
                w=r['weights']; self.assertTrue(all(type(x) is int and 0<=x<=n for x in w))
                self.assertEqual(sum(w),n)
                expected=[0,0,0]; old=LEVELS.index(r['current']); new=LEVELS.index(r['destination'])
                elapsed=0 if r['fadeStart'] is None else t-r['fadeStart']
                expected[old]+=n-elapsed; expected[new]+=elapsed
                self.assertEqual(w,expected)
                if t and any(s['id']==r['id'] for s in ROWS[t-1]['groups']):
                    self.assertLessEqual(sum(abs(a-b) for a,b in zip(w,row(t-1,r['id'])['weights'])),2)
        self.assertEqual({r['current'] for f in ROWS for r in f['groups']},set(LEVELS))

    def test_remove_midfade_and_fresh_return(self):
        self.assertEqual(row(46,'C')['fadeStart'],45)
        self.assertEqual(row(46,'C')['weights'],[4,1,0])
        self.assertIn({'tick':47,'group':'C','kind':'remove','interrupted':True},EVENTS)
        for t in range(47,112):
            self.assertNotIn('C',[r['id'] for r in ROWS[t]['groups']])
        self.assertFalse(any(e['group']=='C' and 47<e['tick']<112 for e in EVENTS))
        self.assertEqual(row(112,'C')['weights'],[5,0,0]); self.assertEqual(row(112,'C')['current'],'Far')
        self.assertEqual(row(112,'C')['requested'],'Near'); self.assertIsNone(row(112,'C')['fadeStart'])
        self.assertEqual(ROWS[46]['allocated']-ROWS[47]['allocated'],2) # Mid representation released, Far slot reserved

    def test_fade_lifecycle_and_convergence(self):
        active={}; counts=Counter()
        for e in EVENTS:
            ident=e['group']; kind=e['kind']; counts[kind]+=1
            if kind=='start':
                self.assertFalse(active); active[ident]=e
            elif kind=='finish':
                start=active.pop(ident); self.assertEqual(e['tick']-start['tick'],C['fadeTicks']); self.assertEqual(e['level'],start['toLevel'])
            elif kind=='remove' and e['interrupted']:
                start=active.pop(ident); self.assertLess(e['tick']-start['tick'],C['fadeTicks'])
        self.assertFalse(active); self.assertEqual(counts['start'],counts['finish']+1)
        self.assertTrue(all(r['current']==r['target']=='Far' and r['fadeStart'] is None for r in ROWS[-1]['groups']))

    def test_invalid_contract_rejected(self):
        for change in ({'hardBudget':8},{'steadyBudget':2},{'nearExit':100},{'fadeTicks':0}):
            with self.assertRaises(AssertionError): simulate(dict(C,**change))
        c=copy.deepcopy(C); c['groups'][1]['id']='A'
        with self.assertRaises(AssertionError): simulate(c)


if __name__=='__main__':
    unittest.main(verbosity=2)
