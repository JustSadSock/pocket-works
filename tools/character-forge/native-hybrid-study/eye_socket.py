"""Reconstruct a local closed socket interface as one exterior patch.
No collision exceptions. Source eye and iris are shape/color references only.
"""
from collections import defaultdict
import numpy as np
import trimesh, shapely
from shapely.geometry import Polygon,Point
from scipy.spatial import Delaunay
from collision import classify

def socket_patch(v,f,colors,eye,ef,iris,eye_color,skin):
    n=len(v);nf=len(f)
    _,pairs=classify(np.r_[v,eye],np.r_[f,ef+n],n,nf)
    cross={a for a,b in pairs if a<nf<=b}
    c=(eye.min(0)+eye.max(0))/2;rad=(eye.max(0)-eye.min(0))/2
    inside=set(np.flatnonzero(np.sum(((v[f].mean(1)-c)/rad)**2,1)<1))
    assert cross and inside
    mesh=trimesh.Trimesh(v,f,process=False);adj=mesh.face_adjacency
    sel=cross|inside
    # Fill socket's enclosed interior, then one topological collar of faces.
    for grow in range(2):
        if grow:sel|=set(adj[np.isin(adj,list(sel)).any(1)].ravel())
        rem=np.setdiff1d(np.arange(nf),sorted(sel));comps=trimesh.graph.connected_components(adj[np.isin(adj,rem).all(1)],nodes=rem);sel=set(range(nf))-set(max(comps,key=len))
    q=f[sorted(sel)];e,k=np.unique(np.sort(np.r_[q[:,[0,1]],q[:,[1,2]],q[:,[2,0]]],1),axis=0,return_counts=True);bd=e[k==1];graph=defaultdict(list)
    for a,b in bd:graph[int(a)].append(int(b));graph[int(b)].append(int(a))
    assert all(len(x)==2 for x in graph.values())
    first=min(graph);loop=[first];prev=first;i=graph[first][0]
    while i!=first:
        assert i not in loop;loop.append(i);j=next(x for x in graph[i] if x!=prev);prev,i=i,j
    assert len(loop)==len(graph)
    border=v[loop];poly=Polygon(border[:,:2]);assert poly.is_valid and poly.area>0
    # Constrained Delaunay with exact boundary vertices and interior refinement.
    # Shapely's constrained triangulation guarantees the polygon boundary. Each
    # triangle is subsequently split at its centroid (no rim T-junctions).
    tri=shapely.constrained_delaunay_triangles(poly);points=[p.copy() for p in border[:,:2]];lookup={tuple(p):i for i,p in enumerate(points)};faces=[]
    for t in tri.geoms:
        ids=[lookup[tuple(x)] for x in np.asarray(t.exterior.coords)[:3]];faces.append(ids)
    for _ in range(2):
        new=[]
        for a,b,d in faces:
            p=(points[a]+points[b]+points[d])/3;k=len(points);points.append(p);new.extend([[a,b,k],[b,d,k],[d,a,k]])
        faces=new
    p=np.array(points);g=np.array(faces);boundary_count=len(loop);newv=[];newc=[]
    ic=(iris.min(0)+iris.max(0))/2;ir=(iris.max(0)-iris.min(0))/2
    for xy in p[boundary_count:]:
        dist=np.linalg.norm(border[:,:2]-xy,axis=1);w=1/np.maximum(dist,1e-8)**3;z0=float(w@border[:,2]/w.sum());d=poly.boundary.distance(Point(xy));t=np.clip(d/.0018,0,1);t=t*t*(3-2*t)
        u=np.sum(((xy-c[:2])/rad[:2])**2);sphere=c[2]+rad[2]*np.sqrt(max(0,1-u));z=z0*(1-t)+sphere*t
        # Iris is authored in the visible cap, not an overlapping geometry layer.
        eyeu=np.linalg.norm((xy-ic[:2])/ir[:2]);iris_color=np.array([.027,.019,.012]) if eyeu<.52 else np.array([.085,.051,.028]);tint=np.array(eye_color) if eyeu>1 else iris_color
        edge=np.clip(d/.0007,0,1);newv.append([*xy,z]);newc.append(np.array(skin)*(1-edge)+tint*edge)
    mapping=np.r_[loop,np.arange(n,n+len(newv))];keep=np.array([i for i in range(nf) if i not in sel]);outf=np.r_[f[keep],mapping[g]];outv=np.r_[v,newv];outc=np.r_[colors,newc];m=trimesh.Trimesh(outv,outf,process=False);m.fix_normals();assert m.is_watertight and m.is_winding_consistent
    report={'sourceCrossPairs':sum(a<nf<=b for a,b in pairs),'sourceCrossFaces':len(cross),'removedSocketFaces':len(sel),'rimVertices':len(loop),'projectedAreaMm2':poly.area*1e6,'newPatchTriangles':len(g),'newVertices':len(newv),'rimCoincidenceMm':0.,'scope':'explicit exterior reconstruction with source globe cap envelope and painted iris; no overlapping separate eye meshes, old counts retained'}
    return outv,m.faces,outc,keep,len(g),report
