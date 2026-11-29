"""Research-only art derivative of a fixed-costume mesh, no rig/clip edits."""
import sys,json,hashlib,time
from pathlib import Path
import numpy as np
from refine_surface import refine

def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def band(x,a,b,w):return smooth(a-w,a+w,x)*(1-smooth(b-w,b+w,x))
def mix(c,target,mask):return c*(1-mask[:,None])+np.asarray(target)*mask[:,None]
def vertex_region(f,regions,n,labels):
    mask=np.zeros(n,bool);mask[np.unique(f[np.isin(regions,labels)])]=True;return mask

def normals(v,f):
    q=v[f];n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);out=np.zeros_like(v)
    for k in range(3):np.add.at(out,f[:,k],n)
    return out/np.maximum(np.linalg.norm(out,axis=1)[:,None],1e-14)

def author(control,dest,refined=True):
    start=time.perf_counter();dest.mkdir(parents=True,exist_ok=True)
    m=json.loads((control/'model.json').read_text());p=m['parts'][0];v=np.array(p['positions']).reshape(-1,3);q=v.copy();f=np.array(p['indices']).reshape(-1,3);regions=np.array(json.loads((control/'face-regions.json').read_text()));c=np.array(p['vertexTint']).reshape(-1,3);x,y,z=v.T;ax=abs(x)
    cloth=vertex_region(f,regions,len(v),['trunk','sleeve L','sleeve R','skirt return']);protected=vertex_region(f,regions,len(v),['leg L','leg R','sole L','sole R','face','eye interface l','eye interface r','hand L','hand R','wrist L','wrist R','collar','skirt return']);movable=cloth&~protected
    if refined:
        regions=refine(p,regions,cloth,protected)
        v=np.array(p['positions']).reshape(-1,3);q=v.copy();f=np.array(p['indices']).reshape(-1,3);c=np.array(p['vertexTint']).reshape(-1,3);x,y,z=v.T;ax=abs(x)
        cloth=vertex_region(f,regions,len(v),['trunk','sleeve L','sleeve R','skirt return']);protected=vertex_region(f,regions,len(v),['leg L','leg R','sole L','sole R','face','eye interface l','eye interface r','hand L','hand R','wrist L','wrist R','collar','skirt return']);movable=cloth&~protected
    shoulder=np.exp(-((y-1.365)/.072)**2)*smooth(.12,.21,ax)*movable
    waist=np.exp(-((y-.995)/.10)**2)*(1-smooth(.20,.28,ax))*movable
    q[:,1]-=.016*shoulder;q[:,0]*=1-.035*shoulder+.085*waist
    front=smooth(.025,.100,z);apronWidth=.105+.073*(1-smooth(.91,1.02,y));apron=front*(1-smooth(apronWidth-(.008 if refined else .016),apronWidth+(.010 if refined else .017),ax))*band(y,.758,1.24,.035)*cloth
    strap=front*(1-smooth(.012 if refined else .009,.020 if refined else .026,abs(ax-(.087+.24*(y-1.24)))))*band(y,1.20,1.405,.028)*cloth
    q[:,2]+=(.009*apron+.004*strap)*movable
    weave=.93+.06*np.sin(90*y+17*x)**2+.035*np.sin(118*z+23*x)**2
    c=mix(c,np.array([.086,.16,.19])*weave[:,None],cloth.astype(float))
    c=mix(c,[.042,.073,.083],band(y,.748,.78,.018)*cloth)
    c=mix(c,np.array([.33,.175,.075])*weave[:,None],apron);c=mix(c,[.30,.15,.065] if refined else [.21,.097,.036],strap)
    if refined:
        stitch=front*band(ax,apronWidth-.012,apronWidth-.002,.006)*band(y,.775,1.23,.020)*cloth;c=mix(c,[.60,.35,.13],stitch*.65)
    belt=band(y,.913,.953,.013)*cloth;c=mix(c,[.065,.031,.014],belt)
    c=mix(c,[.52,.33,.095],belt*front*(1-smooth(.018,.043,abs(x-.015))))
    pocket=front*band(x,-.115,-.025,.016)*band(y,1.01,1.105,.022)*apron
    q[:,2]+=.010*pocket*movable;c=mix(c,[.215,.098,.035],pocket)
    c=mix(c,[.43,.25,.11],front*band(x,-.115,-.025,.016)*band(y,1.085,1.113,.012)*apron)
    cuff=vertex_region(f,regions,len(v),['sleeve L','sleeve R','wrist L','wrist R'])*band(y,.855,.915,.012);c=mix(c,[.66,.59,.44],cuff)
    c=mix(c,[.62,.55,.41],vertex_region(f,regions,len(v),['collar']).astype(float))
    legs=vertex_region(f,regions,len(v),['leg L','leg R']);c=mix(c,[.20,.20,.153],legs*smooth(.17,.22,y));c=mix(c,[.091,.044,.021],legs*(1-smooth(.14,.19,y)));c=mix(c,[.22,.115,.046],legs*band(y,.14,.165,.01))
    for label in ['eye interface l','eye interface r']:
        ids=np.unique(f[regions==label]);rim=np.intersect1d(ids,np.unique(f[regions!=label]));interior=np.setdiff1d(ids,rim);center=v[ids].mean(0);radius=np.sqrt(((v[interior,0]-center[0])/.0050)**2+((v[interior,1]-center[1])/.0045)**2);col=np.tile([.60,.56,.48],(len(interior),1));col=mix(col,[.10,.075,.042],1-smooth(.65,1.0,radius));col=mix(col,[.015,.013,.010],1-smooth(.22,.46,radius));c[interior]=col
    p['positions']=q.ravel().tolist();p['normals']=normals(q,f).ravel().tolist();p['vertexTint']=np.clip(c,0,1).ravel().tolist();m['spec']['recipe']='research-leatherworker-art-derivative';m['spec']['provenance'].append({'author':'Pocket Works','license':'original authoring','origin':'Independent art derivative of frozen F-rocker; continuous relief and palette, '+('conforming garment art tessellation; unchanged rig and clips' if refined else 'unchanged topology, rig and clips')});m['approval']='research-only';m['statistics']['triangleCount']=sum(len(t['indices'])//3 for t in m['parts']);m['statistics']['vertices']=sum(len(t['positions'])//3 for t in m['parts'])
    assert np.array_equal(q[protected],v[protected]);assert np.isfinite(q).all()
    (dest/'model.json').write_text(json.dumps(m,separators=(',',':'),allow_nan=False));(dest/'face-regions.json').write_text(json.dumps(regions.tolist(),separators=(',',':')));(dest/'art-receipt.json').write_text(json.dumps({'sourceModelSha256':hashlib.sha256((control/'model.json').read_bytes()).hexdigest(),'sourceGLBSha256':hashlib.sha256((control/'character.glb').read_bytes()).hexdigest(),'maxMoveMm':float(np.linalg.norm(q-v,axis=1).max()*1000),'changedVertices':int(np.any(q!=v,axis=1).sum()),'protectedVertices':int(protected.sum()),'seconds':time.perf_counter()-start,'scope':'art-led relief/palette derivative, no production acceptance'},indent=2))
if __name__=='__main__':author(Path(sys.argv[1]),Path(sys.argv[2]),'--coarse' not in sys.argv)
