import unittest,numpy as np,trimesh
from dressed_ops import Surface,weights
class TestSurface(unittest.TestCase):
 def test_unrelated_closed_swept_component(self):
  s=Surface();a=s.ring_at(np.array([0.,0,0]),np.array([0.,1,0]),.2,.1,12,weights(0),np.array([.2,.3,.4]));b=s.ring_at(np.array([0.,.4,0]),np.array([0.,1,0]),.1,.15,12,weights(0,1,.5),np.array([.4,.3,.2]));s.strip(a,s.align(a,b),'shaft');s.close(a,[0,0,0],weights(0),[.2,.3,.4],'cap');s.close(b,[0,.4,0],weights(1),[.4,.3,.2],'cap');m=trimesh.Trimesh(s.P,s.F,process=False);m.fix_normals();self.assertTrue(m.is_watertight);self.assertTrue(m.is_winding_consistent);self.assertEqual(m.body_count,1);self.assertGreater(m.volume,0);self.assertEqual(len(s.regions),len(s.F));self.assertTrue(all(abs(sum(w.values())-1)<1e-8 for w in s.W))
if __name__=='__main__':unittest.main()
