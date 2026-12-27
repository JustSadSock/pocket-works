"""Append standard rigid glTF nodes/channels to an archived native GLB.
Uses existing animation and exact support triangle IDs. No skin or original clip edits.
CLI follows pose_tailor.py + composed document + generic groups JSON.
"""
from pose_tailor import *
from rigid_surface import rigid_fit,triangle_frame,selftest
from copy import deepcopy
selftest();full=json.loads(Path(sys.argv[6]).read_text());spec={p['name']:p for p in full['parts']};groups=json.loads(Path(sys.argv[7]).read_text());g=deepcopy(doc);buf=bytearray(raw)
def append_acc(data,typ):
 width={'SCALAR':1,'VEC3':3,'VEC4':4}[typ];a=np.asarray(data,dtype='<f4').reshape(-1,width);assert np.isfinite(a).all();buf.extend(b'\0'*(-len(buf)%4));off=len(buf);payload=a.tobytes();buf.extend(payload);g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(payload)});ac={'bufferView':len(g['bufferViews'])-1,'componentType':5126,'count':len(a),'type':typ}
 if typ=='SCALAR':ac.update(min=[float(a.min())],max=[float(a.max())])
 g['accessors'].append(ac);return len(g['accessors'])-1
parts={}
for mesh in doc['meshes']:
 for p in mesh['primitives']:
  name=p['extras']['part'];a=p['attributes'];parts[name]={'primitive':p,'v':acc(a['POSITION']).astype(float),'f':acc(p['indices']).reshape(-1,3).astype(np.int64),'j':np.c_[acc(a['JOINTS_0']),acc(a['JOINTS_1'])],'w':np.c_[acc(a['WEIGHTS_0']),acc(a['WEIGHTS_1'])].astype(float)}
assert len(doc['meshes'])==1 and len(doc['skins'])==1
moved=set();records=[]
for group in groups:
 name=group['name'];host=group['host'];names=group['parts'];assert host not in names and not (set(names)&moved);moved.update(names);h=parts[host];support=spec[group['anchorPart']]['authoredSpec']['fixedBindings'];assert spec[group['anchorPart']]['authoredSpec']['fixedHost']==host
 for a in support:assert np.array_equal(h['f'][a['face']],a['vertices']) and abs(sum(a['bary'])-1)<1e-8
 faceids=sorted({a['face'] for a in support});support_ids=np.unique(h['f'][faceids]);rest=h['v'][support_ids];rigid_fit(rest,rest)
 primitives=[]
 for p in names:
  q=deepcopy(parts[p]['primitive']);q['attributes']={k:v for k,v in q['attributes'].items() if not k.startswith(('JOINTS_','WEIGHTS_'))};primitives.append(q)
 mesh_index=len(g['meshes']);g['meshes'].append({'name':name,'primitives':primitives});node=len(g['nodes']);g['nodes'].append({'name':name,'mesh':mesh_index,'extras':{'study':'rigid surface frame','host':host,'supportVertexIds':support_ids.tolist(),'supportFaceIds':faceids}});g['scenes'][g['scene']]['nodes'].append(node)
 record={'group':name,'host':host,'parts':names,'anchorPart':group['anchorPart'],'node':node,'supportVertexIds':support_ids.tolist(),'supportFaceIds':faceids,'clips':{}}
 for ai,a in enumerate(doc['animations']):
  action=a['name'];times=acc(a['samplers'][0]['input']).ravel();q=[];ts=[];errors=[]
  for phase in times/times[-1]:
   r,t,_,_=transforms(action,float(phase));posed=skin(h['v'],h['j'],h['w'],r,t);r0,t0,e=rigid_fit(rest,posed[support_ids]);rot=R.from_matrix(r0).as_quat();rot=-rot if q and np.dot(rot,q[-1])<0 else rot;q.append(rot);ts.append(t0);errors.append(float(max(e)*1000))
  for path,values,typ in [('rotation',q,'VEC4'),('translation',ts,'VEC3')]:
   clip=g['animations'][ai];sm=len(clip['samplers']);clip['samplers'].append({'input':a['samplers'][0]['input'],'output':append_acc(values,typ),'interpolation':'LINEAR'});clip['channels'].append({'sampler':sm,'target':{'node':node,'path':path}})
  record['clips'][action]={'keys':len(times),'maxSupportFitErrorMm':max(errors)}
 records.append(record)
g['meshes'][0]['primitives']=[p for p in g['meshes'][0]['primitives'] if p['extras']['part'] not in moved];assert len(g['meshes'][0]['primitives'])+len(moved)==len(doc['meshes'][0]['primitives']);assert g['skins']==doc['skins'] and g['nodes'][:len(doc['nodes'])]==doc['nodes'];assert all(a['channels']==b['channels'][:len(a['channels'])] and a['samplers']==b['samplers'][:len(a['samplers'])] for a,b in zip(doc['animations'],g['animations']))
g['extras']['rigidSurfaceStudy']={'productionAdmission':False,'groups':records,'baseNativeSource':glb_path.split('/')[-1]};buf.extend(b'\0'*(-len(buf)%4));g['buffers'][0]['byteLength']=len(buf);js=json.dumps(g,separators=(',',':'),allow_nan=False).encode();js+=b' '*(-len(js)%4);blob=struct.pack('<III',0x46546c67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(buf),0x004e4942)+buf;(out/'rigid-surface-study.glb').write_bytes(blob);(out/'rigid-surface-spec.json').write_text(json.dumps(records,indent=2));print('baked',len(blob),'bytes',records,flush=True)
