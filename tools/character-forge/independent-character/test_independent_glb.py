"""Synthetic structural control (not an authored character or runtime qualification)."""
import unittest,struct,json,tempfile
from pathlib import Path
from copy import deepcopy
import numpy as np
from independent_glb import inspect,admit,historical_profile

def pack(g,b):
 j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);b=bytes(b)+b'\0'*(-len(b)%4);return struct.pack('<III',0x46546c67,2,28+len(j)+len(b))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(b),0x004e4942)+b

def fixture():
 g={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0,3]}],'nodes':[{'name':'author-root','children':[1]},{'name':'elbow-custom','translation':[0,.3,0],'rotation':[0,0,.382683432365,.923879532511],'children':[2]},{'name':'hand-custom','translation':[0,.2,0],'children':[4]},{'name':'external-skin','mesh':0,'skin':0},{'name':'tool-socket','mesh':1,'translation':[0,.05,0]}],'meshes':[],'skins':[],'animations':[],'materials':[{'pbrMetallicRoughness':{'baseColorFactor':[.3,.4,.2,1]}}],'buffers':[{'byteLength':0}],'bufferViews':[],'accessors':[]};b=bytearray()
 def acc(v,t,dt,c):
  q=np.array(v,dtype=dt);b.extend(b'\0'*(-len(b)%4));i=len(g['bufferViews']);g['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':q.nbytes});b.extend(q.tobytes());g['accessors'].append({'bufferView':i,'componentType':c,'count':len(q),'type':t});return len(g['accessors'])-1
 pos=acc([[0,0,0],[.1,.3,0],[-.1,.3,0]],'VEC3','<f4',5126);ind=acc([0,1,2],'SCALAR','<u2',5123);j=acc([[0,1,2,0]]*3,'VEC4','<u2',5123);w=acc([[.3,.4,.3,0]]*3,'VEC4','<f4',5126);m=acc([[0,0,0],[.01,0,0],[-.01,0,0]],'VEC3','<f4',5126);g['meshes']=[{'weights':[0],'primitives':[{'attributes':{'POSITION':pos,'JOINTS_0':j,'WEIGHTS_0':w},'indices':ind,'material':0,'targets':[{'POSITION':m}]}]},{'primitives':[{'attributes':{'POSITION':pos},'indices':ind,'material':0}]}];ib=[];world=np.eye(4);ib.append(world.copy());ang=np.pi/4;local=np.array([[np.cos(ang),-np.sin(ang),0,0],[np.sin(ang),np.cos(ang),0,.3],[0,0,1,0],[0,0,0,1]]);world=world@local;ib.append(np.linalg.inv(world));local=np.eye(4);local[1,3]=.2;world=world@local;ib.append(np.linalg.inv(world));g['skins']=[{'joints':[0,1,2],'inverseBindMatrices':acc(np.array(ib).transpose(0,2,1).reshape(3,16),'MAT4','<f4',5126)}];times=acc([0,1],'SCALAR','<f4',5126);rot=acc([[0,0,.382683432365,.923879532511],[0,0,.70710678,.70710678]],'VEC4','<f4',5126);morph=acc([0,.5],'SCALAR','<f4',5126);g['animations']=[{'name':'own-idle','samplers':[{'input':times,'output':rot},{'input':times,'output':morph}],'channels':[{'sampler':0,'target':{'node':1,'path':'rotation'}},{'sampler':1,'target':{'node':3,'path':'weights'}}]}];g['buffers'][0]['byteLength']=len(b);return g,b
class Test(unittest.TestCase):
 def test_distinct_rig(self):
  g,b=fixture();r=inspect(pack(g,b));self.assertEqual(r['jointCount'],3);self.assertEqual(r['rigidNodes'],[4]);self.assertEqual(r['morphTargetsByNode'][3],1);self.assertFalse(historical_profile(r,{'idle':'own-idle'})['inventoryGate']);self.assertFalse(historical_profile({**r,'jointCount':193},{'idle':'own-idle','walk':'own-idle'})['checks']['joints']);self.assertEqual(r['maxInfluences'],3)
 def test_real_overbudget_rig(self):
  g,b=fixture();skin=g['skins'][0];old=g['accessors'][skin['inverseBindMatrices']];oldv=g['bufferViews'][old['bufferView']];matrices=bytes(b[oldv['byteOffset']:oldv['byteOffset']+oldv['byteLength']]);extra=list(range(len(g['nodes']),len(g['nodes'])+190));g['nodes'].extend({'name':f'aux-{i}'} for i in extra);g['nodes'][0]['children'].extend(extra);skin['joints'].extend(extra);b.extend(b'\0'*(-len(b)%4));off=len(b);b.extend(matrices);b.extend(np.tile(np.eye(4,dtype='<f4'),(190,1,1)).tobytes());old.update(count=193,bufferView=len(g['bufferViews']));g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':193*64});g['buffers'][0]['byteLength']=len(b);r=inspect(pack(g,b));self.assertEqual(r['jointCount'],193);self.assertFalse(historical_profile(r,{'idle':'own-idle','walk':'own-idle'})['checks']['joints']);self.assertFalse(historical_profile(r,{'idle':'own-idle','walk':'own-idle'})['checks']['distinctClipRoles'])
 def test_bytes(self):
  g,b=fixture();blob=pack(g,b)
  with tempfile.TemporaryDirectory() as root:
   p=Path(root);(p/'in.glb').write_bytes(blob);r=admit(p/'in.glb',p/'out.glb',p/'report.json',{});self.assertEqual((p/'out.glb').read_bytes(),blob);self.assertTrue(r['byteIdentical']);self.assertFalse(r['historicalProfile']['productionAccepted']);self.assertRaises(ValueError,admit,p/'in.glb',p/'out.glb',p/'report.json',{})
 def test_negatives(self):
  for mutation in [lambda g:g['nodes'][2]['children'].append(0),lambda g:g['skins'][0]['joints'].__setitem__(0,99),lambda g:g['bufferViews'][0].update(byteLength=1),lambda g:g['animations'][0]['channels'].append(deepcopy(g['animations'][0]['channels'][0])),lambda g:g.update(images=[{'uri':'https://example.com/a.png'}]),lambda g:g.update(extensionsRequired=['KHR_draco_mesh_compression']),lambda g:g['nodes'][1].update(matrix=[1]*16)]:
   g,b=fixture();mutation(g);self.assertRaises(ValueError,inspect,pack(g,b))
 def test_weights(self):
  g,b=fixture();a=g['accessors'][g['meshes'][0]['primitives'][0]['attributes']['WEIGHTS_0']];off=g['bufferViews'][a['bufferView']]['byteOffset'];struct.pack_into('<f',b,off,.9);self.assertRaises(ValueError,inspect,pack(g,b))
if __name__=='__main__':unittest.main()
