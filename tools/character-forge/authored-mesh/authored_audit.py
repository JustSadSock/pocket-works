"""Actual final GLB independent full original + authored clip audit; no geometry exemptions."""
from lower_depth import *
from collections import defaultdict
from time import perf_counter
start=perf_counter();path=Path(sys.argv[6]);data=decode(path);spec={p['name']:p for p in json.loads(Path(sys.argv[7]).read_text())['parts']};g=data[3];b=path.read_bytes();njson=struct.unpack_from('<I',b,12)[0];raw1=b[28+njson:]
def rd(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];return np.frombuffer(raw1,dtype='<f4',count=a['count']*{'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
for a in g['animations']:
 rot={};tr={}
 for c in a['channels']:
  j=c['target']['node'];s=a['samplers'][c['sampler']];t=rd(s['input']).ravel();v=rd(s['output']);assert s.get('interpolation','LINEAR')=='LINEAR'
  if j>=len(J):continue
  if c['target']['path']=='rotation':rot[j]=(t,Slerp(t,R.from_quat(v)))
  elif c['target']['path']=='translation':tr[j]=(t,v)
 assert set(rot)==set(range(len(J)));clips[a['name']]=(rot,tr)
assert set(data[0])==set(spec)
layer=[p['name'] for p in spec.values() if p.get('layer',0)>0];off=0;faces=[];owner=[];localids=[];edge={}
for name in layer:
 v,f,j,w=data[0][name];p=spec[name];assert np.array_equal(f.ravel(),p['indices']) and np.allclose(v.ravel(),p['positions'],atol=2e-7,rtol=0);faces.append(f+off);off+=len(v);owner.extend([name]*len(f));localids.extend(range(len(f)));e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);edge[name]=(e,np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1))
faces=np.concatenate(faces);cut=len(faces);faces=np.r_[faces,BF+off];owner+=['source anatomy']*len(BF);localids+=list(range(len(BF)));anchors=[]
for name,p in spec.items():
 s=p.get('authoredSpec',{});bb=s.get('fixedBindings');host=s.get('fixedHost')
 if bb is None:continue
 v=data[0][name][0];h,hf,*_=data[0][host];ids=np.array([x['vertex'] for x in bb]);hi=np.array([x['vertices'] for x in bb]);bary=np.array([x['bary'] for x in bb]);assert np.array_equal(hi,hf[[x['face'] for x in bb]]);rest=np.linalg.norm(v[ids]-np.einsum('nij,ni->nj',h[hi],bary),axis=1);anchors.append((name,host,s['fixedZoneKind'],ids,hi,bary,rest))
assert len(anchors)==5
walk=[i/48 for i in range(49)]+[(6*i+.5)/48 for i in range(8)]+[.26,.29,.77];idle=[i/8 for i in range(9)];phases=[('rest',0)]+[('idle',i) for i in idle]+[('walk',i) for i in walk]+[('artisan-idle-contact-ik-v2',i) for i in idle]+[('artisan-walk-contact-ik-v2',i) for i in walk];rows=[];summ={};depth=[]
for action,phase in phases:
 r,t,_,_=transforms(action,phase);anatomy=skin(B,bj,bw,r,t);p={name:posed(data,name,action,phase) for name in layer};_,pairs=classify(np.r_[np.concatenate([p[name] for name in layer]),anatomy],faces,off,cut);raw=defaultdict(list)
 for a,b in pairs:raw[owner[a],owner[b]].append([localids[a],localids[b]])
 row={'action':action,'phase':phase,'self':sum(len(v) for (a,b),v in raw.items() if a==b),'body':sum(len(v) for (a,b),v in raw.items() if b=='source anatomy'),'layer':sum(len(v) for (a,b),v in raw.items() if a!=b and b!='source anatomy'),'rawPairs':[{'a':a,'b':b,'pairs':v} for (a,b),v in sorted(raw.items())],'stretch':{},'attachments':[]}
 for name,(e,l) in edge.items():
  v=p[name];good=l>1e-6;q=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)[good]/l[good];row['stretch'][name]={'max':float(q.max()),'p95':float(np.sort(q)[int((len(q)-1)*.95)]),'collapsed':int((q<.1).sum()),'shortEdges':int((~good).sum())}
 for name,host,kind,ids,hi,bary,rest in anchors:
  d=p[name];h=p[host];gap=np.linalg.norm(d[ids]-np.einsum('nij,ni->nj',h[hi],bary),axis=1);size=0. if kind!='rigid' else float(np.max(abs(np.linalg.norm(d-d[0],axis=1)-np.linalg.norm(data[0][name][0]-data[0][name][0][0],axis=1)))*1000);row['attachments'].append({'part':name,'maxGapMm':float(gap.max()*1000),'maxDeltaMm':float(abs(gap-rest).max()*1000),'rigidErrorMm':size,'gate':bool(gap.max()<=.018 and abs(gap-rest).max()<=.006 and size<=.1)})
 if phase in [0,.26,.29,.77,38/48] and action not in ['idle','artisan-idle-contact-ik-v2']:
  for name in ['trousers L','trousers R','boot L','boot R','authored artisan tunic','belt pouch','beard','scalp cropped']:
   m=metric(data,name,spec,action,phase);depth.append({'action':action,'phase':phase,'part':name,**m})
 rows.append(row);group='adapted' if action.startswith('artisan-') else 'original';z=summ.setdefault(group,{'states':0,'maxima':{'self':0,'body':0,'layer':0},'stretch':{},'allAttachmentsPass':True});z['states']+=1;z['allAttachmentsPass']&=all(a['gate'] for a in row['attachments'])
 for k in z['maxima']:z['maxima'][k]=max(z['maxima'][k],row[k])
 for name,m in row['stretch'].items():
  zz=z['stretch'].setdefault(name,{k:0 for k in m})
  for k in m:zz[k]=max(zz[k],m[k])
 print(action,round(phase,4),row['self'],row['body'],row['layer'],flush=True)
 # Persist progress if a later expensive depth query is interrupted.
 if len(rows)%10==0:(out/'authored-audit-progress.json').write_text(json.dumps({'completed':len(rows),'planned':len(phases),'summary':summ,'rows':rows},separators=(',',':'),allow_nan=False))
for z in summ.values():z['fullGate']=not any(z['maxima'].values()) and z['allAttachmentsPass'] and all(x['max']<=1.6 and x['p95']<=1.15 and x['collapsed']==x['shortEdges']==0 for x in z['stretch'].values())
(out/'authored-full-audit.json').write_text(json.dumps({'summary':summ,'rows':rows,'depth':depth,'scope':'actual final GLB, full source anatomy, original 70 and 69 adapted discrete states; depth signed/parity and centroid approximate area, no collision exemptions; not continuous or runtime admission','seconds':perf_counter()-start},separators=(',',':'),allow_nan=False));print(json.dumps(summ,indent=2))
