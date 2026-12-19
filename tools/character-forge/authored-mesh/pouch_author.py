"""Original compact purse, with a tapered suspension neck and exact host triangle bindings."""
from motion_cut import *
from time import perf_counter
import trimesh
start=perf_counter();base=json.loads(Path(sys.argv[6]).read_text());old=json.loads(Path(sys.argv[7]).read_text());oldparts={p['name']:p for p in old['parts']};parts={p['name']:p for p in base['parts']}
for name in ['boot L','boot R']:parts[name]=oldparts[name]
loop=parts['pouch belt loop'];lv=np.array(loop['positions']).reshape(-1,3);lf=np.array(loop['indices']).reshape(-1,3);center=lv.mean(0);radial=center.copy();radial[1]=0;radial/=np.linalg.norm(radial);tangent=np.array([-radial[2],0,radial[0]]);anchor=lv[np.argmax(lv@radial-.35*lv[:,1])];anchor=anchor+radial*.004
rings=[(0,.009,.005,0),(-.009,.012,.006,.006),(-.021,.031,.014,.023),(-.038,.037,.020,.029),(-.057,.032,.018,.030),(-.069,.020,.012,.028),(-.075,.008,.005,.025)];N=24;angles=np.arange(N)*2*np.pi/N;v=[]
for y,width,depth,shift in rings:
 for a in angles:
  u=np.cos(a);z=np.sin(a);fold=1+.035*np.cos(5*a+3*y/.075);v.append(anchor+np.array([0,y,0])+tangent*(width*u*fold)+radial*(shift+depth*z*fold))
v=np.array(v);f=[]
for k in range(len(rings)-1):
 for i in range(N):
  a=k*N+i;b=k*N+(i+1)%N;c=a+N;d=b+N;f.extend([[a,b,d],[a,d,c]])
for i in range(1,N-1):f.extend([[0,i+1,i],[(len(rings)-1)*N,(len(rings)-1)*N+i,(len(rings)-1)*N+i+1]])
f=np.array(f,dtype=np.int64);m=trimesh.Trimesh(v,f,process=False);m.fix_normals();assert m.is_watertight and m.is_winding_consistent and m.volume>0;f=m.faces;bone=loop['joints8'][0];j=np.tile([bone,0,0,0,0,0,0,0],(len(v),1));w=np.tile([1.,0,0,0,0,0,0,0],(len(v),1));p=make_part('belt pouch',v,f,j,w,len(v),[.24,.117,.055],{'kind':'leather','roughness':.89,'metallic':0},{'construction':'compact hand-drafted seven-section purse, narrowed suspension neck','host':'pouch belt loop','fixedHost':'pouch belt loop','fixedZoneKind':'rigid'});p.pop('outerVertexCount');p['layer']=4
loc=vtk.vtkStaticCellLocator();loc.SetDataSet(poly(lv,lf));loc.BuildLocator();rows=[]
for i in range(N):
 c=[0.,0.,0.];cell=vtk.reference(0);sub=vtk.reference(0);dist=vtk.reference(0.);loc.FindClosestPoint(v[i],c,cell,sub,dist);ids=lf[int(cell)];tri=lv[ids];uv=np.linalg.lstsq(np.c_[tri[1]-tri[0],tri[2]-tri[0]],np.array(c)-tri[0],rcond=None)[0];bary=np.maximum(0,np.r_[1-uv.sum(),uv]);bary/=bary.sum();rows.append({'vertex':i,'face':int(cell),'vertices':ids.tolist(),'bary':bary.tolist(),'restDistance':float(np.linalg.norm(v[i]-bary@tri))})
p['authoredSpec']['fixedBindings']=sorted(rows,key=lambda a:a['restDistance'])[:4];p['attachmentSpec']={'type':'fitted-interface','host':'pouch belt loop'};t=.83+.10*np.cos(np.tile(angles,len(rings))*4)**2+.05*np.sin(v[:,1]*102)**2;p['vertexTint']=np.repeat(t[:,None],3,axis=1).ravel().tolist();parts['belt pouch']=p;base['parts']=list(parts.values());(out/'composed-document.json').write_text(json.dumps(base,separators=(',',':'),allow_nan=False));(out/'pouch-timing.json').write_text(json.dumps({'geometryAndBindingsSeconds':perf_counter()-start,'triangles':sum(len(p['indices'])//3 for p in base['parts']),'anchors':p['authoredSpec']['fixedBindings']},indent=2));print('pouch',p['authoredSpec']['fixedBindings'],flush=True)
