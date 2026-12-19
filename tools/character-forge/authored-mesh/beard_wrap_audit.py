"""139-state isolated beard candidate vs all existing layered parts and full anatomy."""
from authored_clips import *
data=load_authored_clips(sys.argv[6]);spec=json.loads(Path(sys.argv[7]).read_text());new=json.loads((out/'beard-wrap-candidate.json').read_text());layer=[p['name'] for p in spec['parts'] if p.get('layer',0)>0 and p['name']!='beard'];v=np.array(new['positions']).reshape(-1,3);f=np.array(new['indices']).reshape(-1,3);j=np.array(new['joints8']).reshape(-1,8);w=np.array(new['weights8']).reshape(-1,8);rows=[]
ph=[('rest',0)]+[(a,k/8) for a in ['idle','artisan-idle-contact-ik-v2'] for k in range(9)]+[(a,k) for a in ['walk','artisan-walk-contact-ik-v2'] for k in [i/48 for i in range(49)]+[(6*i+.5)/48 for i in range(8)]+[.26,.29,.77]]
for a,p in ph:
 r,t,_,_=transforms(a,p);d=skin(v,j,w,r,t);vs=[d];fs=[f];off=len(v);owner=['beard']*len(f)
 for name in layer:
  vv,g,jj,ww=data[0][name];z=vv if a=='rest' else skin(vv,jj,ww,r,t) if jj is not None else posed(data,name,a,p);vs.append(z);fs.append(g+off);owner.extend([name]*len(g));off+=len(z)
 vs.append(skin(B,bj,bw,r,t));fs.append(BF+off);owner.extend(['source anatomy']*len(BF));av=np.concatenate(vs);af=np.concatenate(fs);tri=av[af];keep=np.all(tri.max(1)>=d.min(0),axis=1)&np.all(tri.min(1)<=d.max(0),axis=1);assert keep[:len(f)].all();owner=np.array(owner)[keep];orig=np.flatnonzero(keep);_,pairs=classify(av,af[keep],len(v),len(f));row={'action':a,'phase':p,'self':sum(y<len(f) for x,y in pairs),'body':sum(owner[y]=='source anatomy' for x,y in pairs),'layer':sum(y>=len(f) and owner[y]!='source anatomy' for x,y in pairs),'rawPairs':[(int(orig[x]),int(orig[y]),str(owner[y])) for x,y in pairs]};rows.append(row)
report={'states':len(rows),'maxima':{k:max(r[k] for r in rows) for k in ['self','body','layer']},'rows':rows,'scope':'new beard against full source body and all existing layered components, original and adapted clips; exact AABB broad phase; other components unchanged; not native export'};(out/'beard-wrap-full-control.json').write_text(json.dumps(report,indent=2));print(report['maxima'])
if len(rows)!=139 or any(report['maxima'].values()):raise RuntimeError('Beard candidate rejected')
