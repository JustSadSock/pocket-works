"""Conforming selective edge subdivision for material/relief artwork; original vertex IDs retained."""
import numpy as np

def refine(p,regions,selected,protected):
    v=np.array(p['positions']).reshape(-1,3);c=np.array(p['vertexTint']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);j=np.array(p['joints']).reshape(-1,4);w=np.array(p['weights']).reshape(-1,4)
    edges=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);edges=edges[selected[edges].all(1)&~protected[edges].any(1)]
    mid={tuple(e):len(v)+i for i,e in enumerate(edges)};jnew=[];wnew=[]
    for a,b in edges:
        d={}
        for i in [a,b]:
            for k,t in zip(j[i],w[i]):
                if t>0:d[int(k)]=d.get(int(k),0)+float(t)*.5
        pairs=sorted(d.items(),key=lambda x:(-x[1],x[0]));assert len(pairs)<=4
        jnew.append([k for k,t in pairs]+[0]*(4-len(pairs)));wnew.append([t for k,t in pairs]+[0.]*(4-len(pairs)))
    tris=[];rr=[]
    for t,r in zip(f,regions):
        a,b,c0=map(int,t);u=mid.get(tuple(sorted((a,b))));s=mid.get(tuple(sorted((b,c0))));z=mid.get(tuple(sorted((c0,a))))
        if u is not None and s is not None and z is not None:out=[[a,u,z],[u,b,s],[z,s,c0],[u,s,z]]
        elif u is not None and s is not None:out=[[a,u,c0],[u,s,c0],[u,b,s]]
        elif s is not None and z is not None:out=[[b,s,a],[s,z,a],[s,c0,z]]
        elif z is not None and u is not None:out=[[c0,z,b],[z,u,b],[z,a,u]]
        elif u is not None:out=[[a,u,c0],[u,b,c0]]
        elif s is not None:out=[[b,s,a],[s,c0,a]]
        elif z is not None:out=[[c0,z,b],[z,a,b]]
        else:out=[t.tolist()]
        tris.extend(out);rr.extend([r]*len(out))
    p['positions']=np.r_[v,v[edges].mean(1)].ravel().tolist();p['vertexTint']=np.r_[c,c[edges].mean(1)].ravel().tolist();p['indices']=np.array(tris).ravel().tolist();p['joints']=np.r_[j,np.array(jnew)].ravel().tolist();p['weights']=np.r_[w,np.array(wnew)].ravel().tolist();return np.array(rr)
