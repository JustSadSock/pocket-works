"""A separate artistic recipe on frozen Leatherworker; no new preset, rig or animation."""
import sys,json,time,hashlib
from pathlib import Path
import numpy as np
from surface_ops import *

def author(src,out,variant='I'):
 start=time.perf_counter();out.mkdir(parents=True,exist_ok=True);m=json.loads((src/'model.json').read_text());p=m['parts'][0];v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);labels=np.array(json.loads((src/'face-regions.json').read_text()));c=np.array(p['vertexTint']).reshape(-1,3);q=v.copy();x,y,z=v.T;ax=abs(x);n=len(v)
 cloth=region(f,labels,n,['trunk','sleeve L','sleeve R']);protected=region(f,labels,n,['face','eye interface l','eye interface r','hand L','hand R','wrist L','wrist R','collar','skirt return','sole L','sole R','leg L','leg R']);movable=cloth&~protected
 shoulder=band(y,1.20,1.405,.065)*smooth(.10,.24,ax)*movable
 sleeve=region(f,labels,n,['sleeve L','sleeve R'])&movable
 q=relax(q,f,np.maximum(shoulder,sleeve*.65),steps=4,strength=.52)
 fold=band(y,.97,1.30,.09)*sleeve;normal=normals(q,f);q=relief(q,normal,.006,fold*(.60+.40*np.cos(22*y+10*z)))
 front=smooth(.05,.105,z);width=.115+.070*(1-smooth(.94,1.04,y));outline=(1-smooth(width-.009,width+.007,ax))*band(y,.785,1.265,.022)*front*cloth
 edge=front*edge_field(ax,width-.010,.013)*band(y,.80,1.24,.024)*cloth
 bottom=front*edge_field(y,.797,.018)*(1-smooth(width-.009,width+.007,ax))*cloth
 strap=front*edge_field(ax,.084+.22*(y-1.24),.025)*band(y,1.23,1.414,.030)*cloth
 q=relief(q,[0,0,1],.014,outline*movable);q=relief(q,[0,0,1],.004,np.maximum(edge,bottom)*movable)
 pocket=front*band(x,-.108,-.018,.010)*band(y,1.004,1.118,.014)*outline
 flap=front*band(x,-.116,-.012,.011)*band(y,1.095,1.125,.009)*outline
 q=relief(q,[0,0,1],.017,pocket*movable);q=relief(q,[0,0,1],.006,flap*movable)
 belt=band(y,.930,.971,.010)*cloth;q=relief(q,normals(q,f),.004,belt*movable)
 buckle=front*band(x,.005,.070,.009)*band(y,.935,.968,.007)*cloth
 q=relief(q,[0,0,1],.008,buckle*movable)
 sheath=front*band(x,.078,.128,.009)*band(y,.853,.986,.013)*outline
 handle=front*band(x,.088,.118,.010)*band(y,.973,1.073,.012)*outline
 q=relief(q,[0,0,1],.013,sheath*movable);q=relief(q,[0,0,1],.012,handle*movable)
 wool=.92+.045*np.sin(110*y+26*x)**2+.03*np.sin(91*z-14*x)**2
 c=paint(c,np.array([.080,.132,.176])*wool[:,None],cloth.astype(float))
 c=paint(c,[.052,.083,.108],band(y,.748,.786,.02)*cloth)
 c=paint(c,np.array([.34,.165,.062])*(.86+.14*np.cos(12*x+9*y)**2)[:,None],outline)
 c=paint(c,[.17,.073,.022],np.maximum(edge,bottom)*.80);c=paint(c,[.58,.34,.13],front*edge_field(ax,width-.019,.007)*band(y,.82,1.23,.02)*cloth)
 c=paint(c,[.31,.142,.049],strap);c=paint(c,[.21,.086,.028],pocket);c=paint(c,[.43,.223,.08],flap)
 c=paint(c,[.06,.027,.014],belt);c=paint(c,[.55,.35,.10],buckle);c=paint(c,[.13,.053,.018],buckle*band(x,.022,.053,.006)*band(y,.944,.958,.004))
 c=paint(c,[.10,.038,.015],sheath);c=paint(c,[.67,.49,.25],handle);c=paint(c,[.24,.12,.04],handle*band(y,1.032,1.041,.006))
 cuffs=region(f,labels,n,['sleeve L','sleeve R','wrist L','wrist R'])*band(y,.855,.923,.014);c=paint(c,[.62,.54,.39],cuffs)
 legs=region(f,labels,n,['leg L','leg R']);legmov=legs&~region(f,labels,n,['sole L','sole R','skirt return','trunk']);volume=band(y,.22,.70,.09)*legmov
 if variant=='I':q[:,0]+=.15*(x-np.sign(x)*.091)*volume
 c=paint(c,[.20,.19,.146],legs*smooth(.17,.23,y));c=paint(c,[.085,.043,.022],legs*(1-smooth(.16,.23,y)));c=paint(c,[.28,.145,.063],legs*band(y,.155,.188,.010))
 assert np.array_equal(q[protected&~legmov],v[protected&~legmov]);assert np.isfinite(q).all()
 p['positions']=q.ravel().tolist();p['normals']=normals(q,f).ravel().tolist();p['vertexTint']=np.clip(c,0,1).ravel().tolist();m['spec']['recipe']='research-leatherworker-finish-'+variant.lower();m['spec']['provenance'].append({'author':'Pocket Works','license':'original authoring','origin':'Separate bounded artistic finish: rounded sleeve, raised apron edge, working pocket and sheathed awl; frozen skeleton and motion'});m['approval']='research-only'
 (out/'model.json').write_text(json.dumps(m,separators=(',',':'),allow_nan=False));(out/'face-regions.json').write_text(json.dumps(labels.tolist(),separators=(',',':')));(out/'art-receipt.json').write_text(json.dumps({'variant':variant,'sourceModelSha256':hashlib.sha256((src/'model.json').read_bytes()).hexdigest(),'sourceGLBSha256':hashlib.sha256((src/'character.glb').read_bytes()).hexdigest(),'maxMoveMm':float(np.linalg.norm(q-v,axis=1).max()*1000),'changedVertices':int(np.any(q!=v,axis=1).sum()),'seconds':time.perf_counter()-start,'scope':'artist recipe; original rig, indices, weights and motion retained'},indent=2))
if __name__=='__main__':author(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3] if len(sys.argv)>3 else 'I')
