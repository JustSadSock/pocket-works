"""Unwelded actual sewn output: strict body/self crossings and sampled penetration."""
from pose_tailor import *
from time import perf_counter
p=json.loads((out/'sewn-raw.json').read_text());draft=json.loads((out/'sew-draft.json').read_text());v=np.array(p['positions']);f=np.array(p['faces']);assert f.tolist()==draft['faces'] and np.isfinite(v).all()
_,pairs=classify(np.r_[v,B],np.r_[f,BF+len(v)],len(v),len(f));selfpairs=[x for x in pairs if x[1]<len(f)];bodypairs=[[a,b-len(f)] for a,b in pairs if b>=len(f)];sd,_,inside=sdf(B,BF,np.r_[v,v[f].mean(1)],True);neg=(sd<0)&inside;area=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1)/2
report={'rawSelf':len(selfpairs),'rawBody':len(bodypairs),'selfPairs':selfpairs,'bodyPairs':bodypairs,'maxDepthMm':float(-sd[neg].min(initial=0)*1000),'sampledAffectedAreaCm2':float(area[neg[len(v):]].sum()*1e4),'signDisagreement':int(((sd<0)!=inside).sum()),'areaMethod':'centroid samples; full source anatomy; open panels before any weld'}
(out/'sequential-raw-audit.json').write_text(json.dumps(report,indent=2));print({k:v for k,v in report.items() if not k.endswith('Pairs')})
