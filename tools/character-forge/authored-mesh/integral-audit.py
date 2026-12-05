"""Independent full-anatomy audit on exact assembled topology, before and after offline drape."""
from pose_tailor import *
draft=json.loads((out/'sew-draft.json').read_text());f=np.array(draft['assembledFaces']);v=np.array(draft['assembledVertices'])
def audit(v):
 assert np.isfinite(v).all()
 _,pairs=classify(np.r_[v,B],np.r_[f,BF+len(v)],len(v),len(f));sp=[x for x in pairs if x[1]<len(f)];bp=[[a,b-len(f)] for a,b in pairs if b>=len(f)];sd,_,inside=sdf(B,BF,np.r_[v,v[f].mean(1)],True);neg=(sd<0)&inside;area=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1)/2
 return {'rawSelf':len(sp),'rawBody':len(bp),'selfPairs':sp,'bodyPairs':bp,'maxDepthMm':float(-sd[neg].min(initial=0)*1000),'sampledAffectedAreaCm2':float(area[neg[len(v):]].sum()*1e4),'sampledInside':int(neg.sum()),'signDisagreement':int(((sd<0)!=inside).sum()),'scope':'open assembled mesh, full source anatomy, centroid sampled area'}
initial=audit(v);report={'initial':initial,'triangles':len(f),'vertices':len(v),'topology':draft['weldTopology']}
if (out/'sewn-assembled.json').exists():
 result=json.loads((out/'sewn-assembled.json').read_text());assert result['faces']==draft['assembledFaces'];report['final']=audit(np.array(result['positions']))
(out/'integral-audit.json').write_text(json.dumps(report,indent=2));print({k:{a:b for a,b in x.items() if not a.endswith('Pairs')} if isinstance(x,dict) else x for k,x in report.items()})
if initial['rawSelf'] or initial['rawBody'] or initial['sampledInside']:raise RuntimeError('Initial construction rejected')
