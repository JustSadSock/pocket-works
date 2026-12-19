"""Actual minimal GLB color accessor regressions; no dependency on author geometry."""
import tempfile,unittest,struct,json
from pathlib import Path
import numpy as np
from audit import glb_data
def fixture(factor,color=None,component=5126,normalized=False):
 g={'asset':{'version':'2.0'},'nodes':[{'name':'root'},{'mesh':0,'skin':0}],'skins':[{'joints':[0]}],'animations':[],'meshes':[{'primitives':[]}],'materials':[{'pbrMetallicRoughness':{'baseColorFactor':factor}}],'bufferViews':[],'accessors':[],'buffers':[{}]};b=bytearray()
 def add(x,kind,ctype,normalize=False):
  dt={5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[ctype];q=np.array(x,dtype=dt);b.extend(b'\0'*(-len(b)%4));off=len(b);b.extend(q.tobytes());g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':q.nbytes});a={'bufferView':len(g['bufferViews'])-1,'componentType':ctype,'type':kind,'count':len(q)}
  if normalize:a['normalized']=True
  g['accessors'].append(a);return len(g['accessors'])-1
 p={'attributes':{'POSITION':add([[0,0,0],[1,0,0],[0,1,0]],'VEC3',5126)},'indices':add([0,1,2],'SCALAR',5123),'material':0};g['meshes'][0]['primitives'].append(p)
 g['skins'][0]['inverseBindMatrices']=add([np.eye(4).ravel()],'MAT4',5126)
 if color is not None:p['attributes']['COLOR_0']=add(color,'VEC4' if len(color[0])==4 else 'VEC3',component,normalized)
 b.extend(b'\0'*(-len(b)%4));g['buffers'][0]['byteLength']=len(b);j=json.dumps(g).encode();j+=b' '*(-len(j)%4);return struct.pack('<III',0x46546c67,2,28+len(j)+len(b))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(b),0x004e4942)+b
class TestColor(unittest.TestCase):
 def check(self,base,color,component,normalized,expected):
  with tempfile.TemporaryDirectory() as root:
   p=Path(root)/'fixture.glb';p.write_bytes(fixture(base,color,component,normalized));a=glb_data(p)[0][0][5];b=glb_data(p)[0][0][5];self.assertEqual(a.dtype,np.float64);np.testing.assert_allclose(a,expected,rtol=1e-7,atol=1e-8);np.testing.assert_array_equal(a,b)
 def test_integer_factor_float(self):self.check([1,1,1,1],[[.25,.5,.75]]*3,5126,False,[[.25,.5,.75]]*3)
 def test_fractional_factor_float_rgba(self):self.check([.2,.4,.8,1],[[.5,.25,.125,1]]*3,5126,False,[[.1,.1,.1]]*3)
 def test_normalized_ubyte(self):self.check([1,.5,1,1],[[255,128,0,255]]*3,5121,True,[[1,64/255,0]]*3)
 def test_normalized_ushort(self):self.check([.5,1,.25,1],[[65535,32768,16384]]*3,5123,True,[[.5,32768/65535,.25*16384/65535]]*3)
 def test_no_color(self):self.check([.1,.2,.3,1],None,5126,False,[[.1,.2,.3]]*3)
 def test_reject_non_normalized_integer(self):
  with tempfile.TemporaryDirectory() as root:
   p=Path(root)/'bad.glb';p.write_bytes(fixture([1,1,1,1],[[1,2,3]]*3,5121,False))
   with self.assertRaises(AssertionError):glb_data(p)
if __name__=='__main__':unittest.main()
