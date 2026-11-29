"""Merchant II: one bounded art-led derivative. No source or motion regeneration."""
import sys,json,time,hashlib
from pathlib import Path
import numpy as np,trimesh
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'dressed-finish'))
sys.path.insert(0,str(here.parent/'dressed-art'))
from surface_ops import smooth,band,paint,region,normals,relax,relief,edge_field
from patch_ops import extrude_patch
from refine_surface import refine

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main(src,out):
 start=time.perf_counter();out.mkdir(parents=True,exist_ok=True)
 assert digest(src/'character.glb')=='e99e34817989a34bc9f17983361b12eb7ea56e9ed26e46e616e367b396301277'
 m=json.loads((src/'model.json').read_text());p=m['parts'][0]
 labels=np.array(json.loads((src/'face-regions.json').read_text()))
 v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);c=np.array(p['vertexTint']).reshape(-1,3)
 original=v.copy();n=len(v);assert n==9298 and len(f)==18592
 joints=np.array(p['joints']).reshape(-1,4);weights=np.array(p['weights']).reshape(-1,4)
 schedule=m['spec']['contactSchedule'];sole=np.unique(np.concatenate([a['soleVertices'] for a in schedule['phases'].values()]))
 frozen=region(f,labels,n,['sole L','sole R','hand L','hand R','wrist L','wrist R','collar','eye interface l','eye interface r'])
 frozen[sole]=True
 # Restore the geometric intent of the old pouch before changing its shape.
 # Its old cap was extruded by (.010,0,.032) and assigned an exact material tint.
 # Use the actual archived patch receipt and its appended rim, not guessed topology.
 patch=json.loads((src/'satchel-patch.json').read_text())
 nold=n-patch['addedVertices'];rim=f[-patch['addedFaces']:]
 cap=np.zeros(n,bool);cap[nold:]=True
 cap|=np.all(np.isclose(c,np.array([.060,.029,.014])*1.7,atol=1e-10),axis=1)
 assert cap.sum()>=patch['addedVertices'] and np.all(cap[rim[rim>=nold]])
 oldcap=cap.copy();v[cap]-=np.array([.010,0,.032])
 x,y,z=v.T
 # New shallow rounded document pouch, retaining a real closed cap/rim.
 u=np.clip((x-.025)/.130,0,1);t=np.clip((y-.865)/.123,0,1)
 swell=(np.sin(np.pi*u)*np.sin(np.pi*t))**.65
 v[cap,0]+=.003;v[cap,2]+=(.014+.017*swell)[cap]
 c=paint(c,[.21,.115,.047],cap.astype(float))
 flap=cap*band(y,.944,.988,.012);c=paint(c,[.36,.205,.087],flap)
 v[cap,2]+=(.003*flap)[cap]
 # Use the same conforming art refinement that worked for the leatherworker,
 # but preserve the exact sole/hand/eye interfaces and all original vertex IDs.
 p['positions']=v.ravel().tolist();p['vertexTint']=c.ravel().tolist()
 cloth=region(f,labels,n,['trunk','sleeve L','sleeve R','skirt return'])
 selected=cloth&~frozen
 t0=time.perf_counter();labels=refine(p,labels,selected,frozen)
 refineSeconds=time.perf_counter()-t0
 v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3)
 j=np.array(p['joints']).reshape(-1,4);w=np.array(p['weights']).reshape(-1,4);c=np.array(p['vertexTint']).reshape(-1,3)
 n=len(v);x,y,z=v.T;ax=abs(x);q=v.copy()
 cloth=region(f,labels,n,['trunk','sleeve L','sleeve R','skirt return'])
 sleeve=region(f,labels,n,['sleeve L','sleeve R'])
 leg=region(f,labels,n,['leg L','leg R'])
 inner=region(f,labels,n,['skirt return'])
 protect=region(f,labels,n,['sole L','sole R','hand L','hand R','wrist L','wrist R','collar','eye interface l','eye interface r'])
 protect[sole]=True
 movable=cloth&~protect&~leg
 shoulder=band(y,1.18,1.415,.07)*smooth(.10,.28,ax)*movable
 sleeveField=band(y,.96,1.36,.05)*sleeve*movable
 # Smooth only the intended garment zones, then restore convincing sleeve volume.
 q=relax(q,f,np.maximum(shoulder,.75*sleeveField),steps=5,strength=.52)
 q=relief(q,normals(q,f),.006,sleeveField*(.65+.35*np.cos(25*y+15*z)))
 # Lengthen the actual outer hem and its return together, avoiding the leg branch.
 hem=(1-smooth(.748,.855,y))*movable
 q[:,1]-=.065*hem
 az=np.arctan2(z-.035,x);rad=np.c_[np.cos(az),np.zeros(n),np.sin(az)]
 folds=band(y,.76,1.025,.055)*movable
 q=relief(q,rad,.007,folds*(.55+.45*np.cos(11*az+6*y)))
 # Thicker calf and thigh about the merchant's own hip center, not Leatherworker's.
 legs=leg&~protect&~cloth
 vol=band(y,.22,.73,.085)*legs
 q[:,0]+=.27*(x-np.sign(x)*.105)*vol
 # Mild forward calf/boot transition volume; all actual sole vertices remain exact.
 q[:,2]+=.004*vol*np.cos(17*y)
 # Restrained cloth colours with broad, not printed, construction lines.
 wine=np.array([.155,.042,.057]);teal=np.array([.035,.115,.125]);fur=np.array([.31,.20,.105]);leather=np.array([.19,.102,.047])
 material=(.90+.10*np.cos(11*az+6*y)**2)
 coat=cloth*band(y,.72,1.20,.035)
 # Preserve pouch colours; vertices with strong brown leather tint exclude coat paint.
 leatherMask=(c[:,0]>.11)&(c[:,1]>.065)&(c[:,2]<.09)&(x>.015)&(x<.19)&(y>.84)&(y<1.01)&(z>.12)
 c=paint(c,wine*material[:,None],coat*(~leatherMask))
 c=paint(c,[.085,.024,.032],band(y,.741,.785,.018)*cloth)
 c=paint(c,[.17,.16,.12],legs*smooth(.19,.25,y))
 cuff=sleeve*band(y,.885,.938,.013);c=paint(c,[.49,.39,.22],cuff)
 # Mature face: protect eyes and collar. The rigid crown is reshaped, not a new scalp.
 rigid=(w[:,0]>.999999)&(j[:,0]==3)
 head=region(f,labels,n,['face'])&rigid&~protect
 crown=head*smooth(1.615,1.65,y)
 brim=head*band(y,1.617,1.648,.013)
 azh=np.arctan2(z-.04,x);rh=np.c_[np.cos(azh),np.zeros(n),np.sin(azh)]
 q=relax(q,f,crown*.75,steps=3,strength=.48)
 q=relief(q,rh,.026,brim)
 q[:,1]-=.013*crown
 c=paint(c,[.025,.022,.019],np.maximum(crown,brim))
 c=paint(c,[.10,.071,.038],brim*.62)
 beard=head*band(y,1.488,1.548,.012)*smooth(.075,.115,z)*(1-smooth(.045,.065,ax))
 c=paint(c,[.16,.145,.12],beard*.88)
 c=paint(c,[.28,.25,.20],beard*(.3+.25*np.cos(155*x+55*y)**2))
 q=relief(q,normals(q,f),.0025,beard*(1-smooth(1.535,1.55,y)))
 # Rebuild the mantle as an actual elevated connected section across the upper coat.
 # Boundary cap and rim share original skin weights: no independent cloth solver.
 t1=time.perf_counter();cent=q[f].mean(1);cx,cy,cz=cent.T
 upper=np.isin(labels,['trunk','sleeve L','sleeve R'])
 mask=upper&(cy>1.205+.055*np.clip(abs(cx)/.32,0,1))&(cy<1.418)&~protect[f].any(1)
 assert mask.sum()>20
 delta=normals(q,f)*(.010+.004*band(y,1.23,1.37,.045))[:,None]
 q,f,j,w,c,labels,mantle=extrude_patch(q,f,j,w,c,labels,mask,delta,fur,teal)
 # Light clasp and edge shading on actual mantle cap.
 cx,cy,cz=q.T
 clasp=band(cx,-.024,.024,.008)*band(cy,1.275,1.328,.013)*smooth(.11,.15,cz)
 c=paint(c,[.49,.30,.065],clasp)
 q=relief(q,[0,0,1],.004,clasp)
 # Keep sole IDs and their source coordinates exactly, including source contacts.
 assert np.array_equal(q[sole],original[sole])
 assert np.array_equal(q[np.flatnonzero(frozen)],original[np.flatnonzero(frozen)])
 mesh=trimesh.Trimesh(q,f,process=False)
 assert mesh.is_watertight and mesh.is_winding_consistent and mesh.body_count==1 and mesh.volume>0
 p.update(positions=q.ravel().tolist(),indices=f.ravel().tolist(),joints=j.ravel().tolist(),weights=w.ravel().tolist(),normals=normals(q,f).ravel().tolist(),vertexTint=np.clip(c,0,1).ravel().tolist())
 m['statistics'].update(triangleCount=len(f),vertices=len(q))
 assert len(f)<=35000
 m['spec']['recipe']='agent-travelling-cloth-merchant-ii'
 m['spec']['provenance'].append({'author':'Pocket Works','license':'original authoring','origin':'Merchant II art-directed coat, raised mantle, fuller legs, head and pouch; Arnolfini-era costume reference, no reference asset copied'})
 m['approval']='Research derivative only; merchant art and profile not admitted'
 before=json.loads((src/'model.json').read_text())
 for key in ['joints','sampledWalk','contacts']:assert m[key]==before[key]
 assert m['spec']['contactSchedule']==before['spec']['contactSchedule']
 (out/'model.json').write_text(json.dumps(m,separators=(',',':'),allow_nan=False))
 (out/'face-regions.json').write_text(json.dumps(labels.tolist(),separators=(',',':')))
 receipt={'sourceGLBSha256':digest(src/'character.glb'),'sourceModelSha256':digest(src/'model.json'),'triangles':len(f),'vertices':len(q),'soleVerticesUnchanged':len(sole),'originalVerticesMoved':int(np.any(q[:len(original)]!=original,axis=1).sum()),'maxOriginalMoveMm':float(np.linalg.norm(q[:len(original)]-original,axis=1).max()*1000),'mantlePatch':mantle,'oldPouchPatch':patch,'refinementSeconds':refineSeconds,'artAfterRefineSeconds':time.perf_counter()-t1,'totalScriptSeconds':time.perf_counter()-start,'authoringMethod':'design first, one substantive derivative; no full wall-clock production comparison','motionPreserved':True,'hiddenBody':'not applicable','productionAccepted':False}
 (out/'art-receipt.json').write_text(json.dumps(receipt,indent=2));print(receipt)
if __name__=='__main__':main(Path(sys.argv[1]),Path(sys.argv[2]))
