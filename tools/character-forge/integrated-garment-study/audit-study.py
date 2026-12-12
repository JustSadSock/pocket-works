"""Independent geometry diagnostics; all raw strict intersections retained."""
import sys,json
from pathlib import Path
import numpy as np,trimesh,vtk
from vtk.util.numpy_support import numpy_to_vtk,numpy_to_vtkIdTypeArray
from PIL import Image,ImageDraw,ImageFont
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parent/'authored-mesh'))
from audit import glb_data,render
from collision import classify
src,out=map(Path,sys.argv[1:3]);t=json.loads((out/'topology.json').read_text());m=json.loads((out/'model.json').read_text());G=np.array(t['positions']);F=np.array(t['faces']);n=t['outerCount'];j=np.array(t['joints8']);w=np.array(t['weights8']);orig=glb_data(src/'makehuman-base.glb');art=glb_data(src/'v9-artisan.glb');assert np.array_equal(orig[1]('rest',0)[2],art[1]('rest',0)[2]);body=orig[0][0];V=body[1];B=body[2];E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],axis=1),axis=0);L=np.linalg.norm(G[E[:,0]]-G[E[:,1]],axis=1);assert L.min()>1e-8
parts=[]
for p in m['parts']:
 v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);js=np.array(p['joints8']).reshape(-1,8);ws=np.array(p['weights8']).reshape(-1,8);col=np.tile([.39,.16,.21] if p['name'].startswith('wool') else [.75,.65,.48] if p['name'].startswith('linen') else [.52,.40,.34],(len(v),1));parts.append((p['name'],v,f,js,ws,col,None))
neutral=[(a,b,c,d,e,np.full_like(f,.48),g) for a,b,c,d,e,f,g in parts];data=(parts,art[1]);gray=(neutral,art[1]);font=ImageFont.load_default(size=18)
def sheet(rows,path,N=640):
 im=Image.new('RGB',(max(len(x[1]) for x in rows)*N,len(rows)*(N+32)),(244,242,235));draw=ImageDraw.Draw(im)
 for i,(name,imgs) in enumerate(rows):
  draw.text((12,i*(N+32)+4),name,fill=(20,20,20),font=font)
  for k,img in enumerate(imgs):im.paste(img,(k*N,i*(N+32)+32))
 im.save(out/path)
angles=[0,np.pi/2,np.pi,.62];cam=(0,1.29,.025)
sheet([(mode,[render(ds,'rest',0,x,N=640,height=.85,center=cam) for x in angles]) for mode,ds in [('Bind / material colors (diagnostic, not PBR)',data),('Bind / untextured geometry',gray)]],'views.png')
sheet([(mode,[render(data,action,phase,x,N=640,height=.85,center=cam) for x in [0,.62,np.pi/2]]) for mode,action,phase in [('Bind','rest',0),('Archived Artisan Idle','idle',0),('Archived Artisan Walk 25%','walk',.25),('Archived Artisan Walk 75%','walk',.75)]],'poses.png')
sheet([('Shoulder / armhole / neckline',[render(data,'rest',0,a,N=640,height=h,center=c,pitch=pitch) for a,h,c,pitch in [(.65,.40,(.17,1.38,.02),.1),(-.85,.37,(-.18,1.28,.04),-.30),(.15,.28,(0,1.46,.045),.18),(2.6,.38,(.11,1.40,.025),.12)]])],'details.png')
sheet([(label,[render(ds,'idle',0,a,N=512,height=.90,center=cam) for a in [0,.62,np.pi/2]]) for label,ds in [('Source MakeHuman Idle',orig),('Hybrid Artisan Idle',art),('Hybrid Merchant Idle',glb_data(src/'v9-merchant.glb'))]],'archived-idle.png',512)
def distance(v,f,q):
 pp=vtk.vtkPoints();pp.SetData(numpy_to_vtk(v.astype(np.float64),deep=True));cells=vtk.vtkCellArray();cells.SetCells(len(f),numpy_to_vtkIdTypeArray(np.c_[np.full(len(f),3),f].astype(np.int64).ravel(),deep=True));mesh=vtk.vtkPolyData();mesh.SetPoints(pp);mesh.SetPolys(cells);dist=vtk.vtkImplicitPolyDataDistance();dist.SetInput(mesh);return np.array([dist.EvaluateFunction(x) for x in q])
rows=[]
for action,phase in [('rest',0),('idle',0),('idle',.5),('walk',.25),('walk',.5),('walk',.75)]:
 r,T,pos,_=art[1](action,phase);g=np.sum((np.einsum('nkij,nj->nki',r[j],G)+T[j])*w[:,:,None],axis=1);v=np.sum((np.einsum('nkij,nj->nki',r[body[3]],V)+T[body[3]])*body[4][:,:,None],axis=1);f=np.r_[B,F+len(v)];vv=np.r_[v,g];_,pairs=classify(vv,f,len(v),len(f));pairs=np.array(pairs,dtype=int).reshape(-1,2);bodySelf=int(np.sum(pairs[:,1]<len(B)));cross=int(np.sum((pairs[:,0]<len(B))&(pairs[:,1]>=len(B))));garmentSelf=int(np.sum(pairs[:,0]>=len(B)));ratio=np.linalg.norm(g[E[:,0]]-g[E[:,1]],axis=1)/L;thickness=np.linalg.norm(g[n:]-g[:n],axis=1)*1000
 dist=distance(v,B,np.r_[g,g[F].mean(1),g[E].mean(1)])*1000;name=action+'-'+str(phase);np.savez_compressed(out/('raw-'+name+'.npz'),trianglePairs=pairs,clearanceMm=dist,edgeStretch=ratio,thicknessMm=thickness)
 row={'action':action,'phase':phase,'bodySelf':bodySelf,'garmentSelf':garmentSelf,'bodyGarment':cross,'signedClearanceMm':np.percentile(dist,[0,5,50,95,100]).tolist(),'negativeSamples':int((dist<0).sum()),'samples':len(dist),'thicknessMm':np.percentile(thickness,[0,50,100]).tolist(),'maxStretch':float(ratio.max()),'p95':float(np.percentile(ratio,95)),'collapsed':int((ratio<.1).sum())};rows.append(row);print(row,flush=True)
(out/'fit-receipt.json').write_text(json.dumps({'rows':rows,'gate':all(not x['bodySelf'] and not x['garmentSelf'] and not x['bodyGarment'] and not x['negativeSamples'] and x['maxStretch']<=1.6 and x['p95']<=1.15 and not x['collapsed'] for x in rows),'scope':'actual source and archive clip transforms on welded physical topology, raw strict triangle pairs retained; signed distances sampled at garment vertices, edge midpoints and face centers; not continuous exact minimum or dynamic qualification'},indent=2))
