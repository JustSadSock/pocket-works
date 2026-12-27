#!/usr/bin/env python3
import argparse, json, math, struct, sys, csv
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R, Slerp

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'authored-mesh'))
from collision import classify

DTYPES={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
WIDTHS={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}

def read_glb(path):
    raw=Path(path).read_bytes()
    magic,version,total=struct.unpack_from('<III',raw,0)
    if magic!=0x46546c67 or version!=2 or total!=len(raw): raise ValueError('Invalid GLB: '+str(path))
    jl=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+jl].decode('utf8'))
    off=20+jl
    bl=struct.unpack_from('<I',raw,off)[0]
    btype=struct.unpack_from('<I',raw,off+4)[0]
    if btype!=0x004e4942: raise ValueError('Missing GLB BIN chunk')
    blob=memoryview(raw)[off+8:off+8+bl]
    def acc(index):
        a=doc['accessors'][index];v=doc['bufferViews'][a['bufferView']]
        dtype=np.dtype(DTYPES[a['componentType']]);width=WIDTHS[a['type']]
        count=a['count'];stride=v.get('byteStride',dtype.itemsize*width)
        start=v.get('byteOffset',0)+a.get('byteOffset',0)
        if stride==dtype.itemsize*width:
            x=np.frombuffer(blob,dtype=dtype,count=count*width,offset=start).reshape(count,width)
        else:
            x=np.ndarray((count,width),dtype=dtype,buffer=blob,offset=start,strides=(stride,dtype.itemsize))
        return x.copy()
    mesh_node=next(i for i,n in enumerate(doc['nodes']) if 'mesh' in n and 'skin' in n)
    primitive=doc['meshes'][doc['nodes'][mesh_node]['mesh']]['primitives'][0]
    attrs=primitive['attributes']
    V=acc(attrs['POSITION']).astype(np.float64)
    F=acc(primitive['indices']).reshape(-1,3).astype(np.int64)
    j0=acc(attrs['JOINTS_0']).astype(np.int64);w0=acc(attrs['WEIGHTS_0']).astype(np.float64)
    if 'JOINTS_1' in attrs:
        j=np.concatenate([j0,acc(attrs['JOINTS_1']).astype(np.int64)],axis=1)
        w=np.concatenate([w0,acc(attrs['WEIGHTS_1']).astype(np.float64)],axis=1)
    else:
        j,w=j0,w0
    skin_doc=doc['skins'][doc['nodes'][mesh_node]['skin']]
    joint_nodes=skin_doc['joints']
    ibm=acc(skin_doc['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    if len(joint_nodes)!=163: raise ValueError('Expected original 163-joint skin')
    parents={child:i for i,node in enumerate(doc['nodes']) for child in node.get('children',[])}
    clips={}
    for anim in doc.get('animations',[]):
        rotations={};translations={};duration=0
        for channel in anim['channels']:
            sampler=anim['samplers'][channel['sampler']]
            ts=acc(sampler['input']).reshape(-1).astype(np.float64)
            vals=acc(sampler['output'])
            node=channel['target']['node'];path0=channel['target']['path']
            duration=max(duration,float(ts[-1]))
            if path0=='rotation': rotations[node]=(ts,vals.astype(np.float64))
            elif path0=='translation': translations[node]=(ts,vals.astype(np.float64))
        clips[anim['name']]={'rotations':rotations,'translations':translations,'duration':duration}
    return {'path':str(path),'doc':doc,'V':V,'F':F,'j':j,'w':w,'ibm':ibm,'joint_nodes':joint_nodes,'parents':parents,'clips':clips,'accessor':acc,'mesh_node':mesh_node}

def bind_pose_transforms(g,P):
    nodes=g['doc']['nodes'];joint_nodes=g['joint_nodes']
    local_q={};local_p={}
    for node_id in joint_nodes:
        node=nodes[node_id]
        local_q[node_id]=R.from_quat(node.get('rotation',[0,0,0,1]))
        local_p[node_id]=np.asarray(node.get('translation',[0,0,0]),dtype=np.float64)
    world_q={};world_p={}
    for node_id in joint_nodes:
        parent=g['parents'].get(node_id,-1)
        if parent<0:
            world_q[node_id]=local_q[node_id];world_p[node_id]=local_p[node_id]
        else:
            world_q[node_id]=world_q[parent]*local_q[node_id]
            world_p[node_id]=world_p[parent]+world_q[parent].apply(local_p[node_id])
    mats=np.asarray([world_q[i].as_matrix() for i in joint_nodes])
    pos=np.asarray([world_p[i] for i in joint_nodes])
    trans=pos-np.einsum('nij,nj->ni',mats,P)
    return mats,trans,pos

def track_value(track,t,rotation=False):
    ts,values=track
    if t<=ts[0]: return R.from_quat(values[0]) if rotation else values[0].copy()
    if t>=ts[-1]: return R.from_quat(values[-1]) if rotation else values[-1].copy()
    if rotation: return Slerp(ts,R.from_quat(values))(float(t))
    k=int(np.searchsorted(ts,t)-1);u=(t-ts[k])/(ts[k+1]-ts[k])
    return values[k]*(1-u)+values[k+1]*u

def sample_transforms(g,action,t,P):
    clip=g['clips'][action];nodes=g['doc']['nodes'];joint_nodes=g['joint_nodes']
    local_q={};local_p={}
    for node_id in joint_nodes:
        node=nodes[node_id]
        local_q[node_id]=R.from_quat(node.get('rotation',[0,0,0,1]))
        local_p[node_id]=np.asarray(node.get('translation',[0,0,0]),dtype=np.float64)
        if node_id in clip['rotations']: local_q[node_id]=track_value(clip['rotations'][node_id],t,True)
        if node_id in clip['translations']: local_p[node_id]=track_value(clip['translations'][node_id],t,False)
    world_q={};world_p={}
    for node_id in joint_nodes:
        parent=g['parents'].get(node_id,-1)
        if parent<0:
            world_q[node_id]=local_q[node_id];world_p[node_id]=local_p[node_id]
        else:
            world_q[node_id]=world_q[parent]*local_q[node_id]
            world_p[node_id]=world_p[parent]+world_q[parent].apply(local_p[node_id])
    mats=np.asarray([world_q[i].as_matrix() for i in joint_nodes])
    pos=np.asarray([world_p[i] for i in joint_nodes])
    trans=pos-np.einsum('nij,nj->ni',mats,P)
    return mats,trans,pos[0]

def skin(g,V,P,mats,trans):
    out=np.zeros_like(V)
    for k in range(g['j'].shape[1]):
        ji=g['j'][:,k]
        transformed=np.einsum('nij,nj->ni',mats[ji],V)+trans[ji]
        out+=transformed*g['w'][:,k,None]
    return out

def qlower(x):
    return float(np.quantile(x,.95,method='lower'))

def joint_region(name):
    if any(x in name for x in ['upperarm','lowerarm','wrist','finger','metacarpal','shoulder','clavicle']): return 'arms'
    if any(x in name for x in ['upperleg','lowerleg','foot','toe']): return 'legs'
    if any(x in name for x in ['head','jaw','temporal','oculi','oris','levator','risorius','orbicularis','eye','tongue','special']): return 'face-head'
    if any(x in name for x in ['spine','breast','pelvis','root']): return 'torso'
    return 'other'

def edge_setup(g,model):
    V=g['V'];F=g['F'];J=model['joints'];P=np.asarray([x['position'] for x in J],dtype=np.float64)
    E=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),axis=1),axis=0)
    L0=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1)
    names=[x['name'] for x in J]
    dominant=g['j'][np.arange(len(V)),np.argmax(g['w'],axis=1)]
    vr=np.asarray([joint_region(names[k]) for k in dominant])
    er=np.where(vr[E[:,0]]==vr[E[:,1]],vr[E[:,0]],'transitions')
    groups={
      'shoulder-girdle':[x for x in names if any(k in x for k in ['spine01','neck01','clavicle','shoulder01','upperarm01','upperarm02'])],
      'elbows':[x for x in names if any(k in x for k in ['upperarm02','lowerarm01','lowerarm02','wrist'])],
      'pelvis-hips':[x for x in names if any(k in x for k in ['root','pelvis.','upperleg01','upperleg02'])],
      'knees':[x for x in names if any(k in x for k in ['upperleg02','lowerleg01','lowerleg02'])],
      'ankles-feet':[x for x in names if any(k in x for k in ['lowerleg02','foot.','toe'])],
      'face-head':[x for x in names if any(k in x for k in ['head','jaw','temporal','eye.','oculi','oris','levator','risorius','orbicularis','special'])],
      'torso':[x for x in names if any(k in x for k in ['root','pelvis.','spine','breast'])]}
    group_weights={}
    for name,items in groups.items():
        ix=np.asarray([names.index(x) for x in items],dtype=np.int64)
        group_weights[name]=(g['w']*np.isin(g['j'],ix)).sum(axis=1)
    lookup={tuple(e):i for i,e in enumerate(E)}
    return P,E,L0,er,group_weights,names,lookup,dominant

def measure_edges(posed,E,L0,er,group_weights):
    L=np.linalg.norm(posed[E[:,0]]-posed[E[:,1]],axis=1)
    ratios=L/np.maximum(L0,1e-12)
    regions={}
    for reg in np.unique(er):
        x=ratios[er==reg]
        regions[str(reg)]={'edges':int(len(x)),'p95':qlower(x),'max':float(x.max()),'collapsed':int((x<.1).sum())}
    groups={}
    for reg,gw in group_weights.items():
        mask=(gw[E[:,0]]>.05)&(gw[E[:,1]]>.05);x=ratios[mask]
        if len(x):groups[reg]={'edges':int(mask.sum()),'p95':qlower(x),'max':float(x.max()),'collapsed':int((x<.1).sum())}
    imax=int(np.argmax(ratios));imin=int(np.argmin(ratios))
    return ratios,{'max':float(ratios[imax]),'maxEdge':E[imax].tolist(),'maxRestMm':float(L0[imax]*1000),'maxPosedMm':float(L[imax]*1000),'p95':qlower(ratios),'collapsed':int((ratios<.1).sum()),'over16':int((ratios>1.6).sum()),'regions':regions,'jointGroups':groups,'min':float(ratios[imin]),'minEdge':E[imin].tolist(),'minRestMm':float(L0[imin]*1000),'minPosedMm':float(L[imin]*1000)}

def markers_for(g,model,side):
    V=g['V'];j=g['j'];w=g['w'];names={x['name']:x['id'] for x in model['joints']}
    foot=names['foot.'+side]
    foot_inf=(w*(j==foot)).sum(axis=1);foot_ids=np.flatnonzero(foot_inf>.35)
    support=foot_ids[V[foot_ids,1]<=V[foot_ids,1].min()+.018]
    z=V[support,2];heel=support[z<=np.quantile(z,.25)];toe=support[z>=np.quantile(z,.75)]
    toe_ids=[names['toe'+str(f)+'-'+str(s)+'.'+side] for f in range(1,6) for s in range(1,4) if 'toe'+str(f)+'-'+str(s)+'.'+side in names]
    influence=(w*np.isin(j,[foot,*toe_ids])).sum(axis=1)
    lowbody=V[V[:,1]<.1,1];cut=np.quantile(lowbody,.9)
    candidates=np.flatnonzero((influence>.15)&(V[:,1]<cut))
    sole=candidates[V[candidates,1]<=V[candidates,1].min()+.012]
    return {'heel':heel,'toe':toe,'sole':sole}

def active_contacts(phase,side):
    side_phase=0.0 if side=='L' else .5
    u=(phase+side_phase)%1
    if u<.12:return u,['heel']
    if u<.46:return u,['heel','toe']
    if u<.58:return u,['toe']
    return u,[]

def contact_audit(g,model,phases):
    P=np.asarray([x['position'] for x in model['joints']],dtype=np.float64)
    marks={s:markers_for(g,model,s) for s in ['L','R']}
    anchors={};rows=[];max_pen=0;max_vert=0;max_centroid_vert=0;max_slip=0;max_centroid_slip=0
    clip=g['clips']['walk'];root=[]
    for phase in phases:
        t=phase*clip['duration'];mats,trans,rootp=sample_transforms(g,'walk',t,P)
        posed=skin(g,g['V'],P,mats,trans);root.append({'phase':float(phase),'position':rootp.tolist()})
        for side in ['L','R']:
            u,active=active_contacts(phase,side);touch=math.floor(phase+(0 if side=='L' else .5))
            row={'phase':float(phase),'side':side,'localPhase':float(u),'active':active,'rootPosition':rootp.tolist()}
            sole_min=float(posed[marks[side]['sole'],1].min());penetration=max(0.0,-sole_min)*1000;max_pen=max(max_pen,penetration)
            row['soleMinY']=sole_min;row['penetrationMm']=penetration
            for group in ['heel','toe']:
                ix=marks[side][group];pts=posed[ix];cent=pts.mean(axis=0);miny=float(pts[:,1].min())
                row[group]={'centroid':cent.tolist(),'minY':miny}
                if group in active:
                    key=(side,group,touch)
                    if key not in anchors:anchors[key]=pts.copy()
                    delta=pts-anchors[key];drift=float(np.linalg.norm(delta[:,[0,2]],axis=1).max()*1000)
                    centroid_drift=float(np.linalg.norm((cent-anchors[key].mean(axis=0))[[0,2]])*1000)
                    centroid_vertical=abs(float(cent[1]))*1000
                    p95_vertical=float(np.quantile(np.abs(pts[:,1]),.95)*1000)
                    max_slip=max(max_slip,drift);max_centroid_slip=max(max_centroid_slip,centroid_drift)
                    max_vert=max(max_vert,p95_vertical);max_centroid_vert=max(max_centroid_vert,centroid_vertical)
                    row[group]['slipMm']=drift;row[group]['centroidSlipMm']=centroid_drift
                    row[group]['verticalErrorMm']=p95_vertical;row[group]['centroidVerticalErrorMm']=centroid_vertical
            rows.append(row)
    return {'maxPenetrationMm':max_pen,'maxVerticalErrorMm':max_vert,'maxCentroidVerticalErrorMm':max_centroid_vert,'maxSlipMm':max_slip,'maxCentroidSlipMm':max_centroid_slip,'pass':max_pen<=3 and max_vert<=10 and max_slip<=10},rows,root

def collision_audit(g,model,action,phases,label,model_name):
    P=np.asarray([x['position'] for x in model['joints']],dtype=np.float64);rows=[];allpairs={}
    for phase in [0,.125,.25,.5,.75,.875,1]:
        mats,trans,_=sample_transforms(g,action,phase*g['clips'][action]['duration'],P)
        posed=skin(g,g['V'],P,mats,trans)
        counts,pairs=classify(posed.astype(np.float64),g['F'].astype(np.int64),len(posed),len(g['F']))
        key=label+'_'+action+'_'+model_name+'_'+str(phase).replace('.','p')
        pair_array=np.asarray(pairs,dtype=np.int64).reshape(-1,2)
        allpairs[key]=pair_array
        rows.append({'set':label,'clip':action,'model':model_name,'phase':phase,'pairs':int(len(pairs)),'counts':np.asarray(counts).tolist(),'firstPairs':pair_array[:12].tolist()})
    return rows,allpairs

def summarize_motion(g,model,action,model_name,label,phases):
    P,E,L0,er,group_weights,names,lookup,dominant=edge_setup(g,model)
    per_state=[];raw=[]
    for phase in phases:
        mats,trans,_=sample_transforms(g,action,phase*g['clips'][action]['duration'],P)
        posed=skin(g,g['V'],P,mats,trans)
        ratios,summary=measure_edges(posed,E,L0,er,group_weights)
        raw.append(ratios.astype(np.float32));per_state.append({'phase':float(phase),**summary})
    raw=np.asarray(raw,dtype=np.float32)
    region_names=per_state[0]['regions'].keys()
    group_names=per_state[0]['jointGroups'].keys()
    max_regions={k:max(x['regions'][k]['p95'] for x in per_state) for k in region_names}
    max_groups={k:max(x['jointGroups'][k]['p95'] for x in per_state) for k in group_names}
    worst=max(per_state,key=lambda x:x['max']);collapsed=max(x['collapsed'] for x in per_state);over16=max(x['over16'] for x in per_state)
    specific={}
    for edge in [(4374,10995),(6335,6390)]:
        ix=lookup.get(tuple(sorted(edge)))
        if ix is not None:
            k=int(np.argmax(raw[:,ix]));specific[str(edge[0])+'-'+str(edge[1])]={'maxRatio':float(raw[k,ix]),'phase':float(phases[k]),'restMm':float(L0[ix]*1000),'posedMm':float(L0[ix]*raw[k,ix]*1000)}
    summary={'maxStretch':max(x['max'] for x in per_state),'maxP95':max(x['p95'] for x in per_state),'maxCollapsedEdges':collapsed,'maxEdgesOver1_6':over16,'uniqueEdgesOver1_6':int((raw>1.6).any(axis=0).sum()),'maxRegionalP95':max_regions,'maxJointGroupP95':max_groups,'worstState':worst,'specificEdges':specific,'sampleCount':len(phases),'deformationPass':max(x['max'] for x in per_state)<=1.6 and all(v<=1.15 for v in max_regions.values()) and collapsed==0}
    return summary,per_state,raw

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--source-model',required=True);ap.add_argument('--form-model',required=True)
    ap.add_argument('--archive-source',required=True);ap.add_argument('--archive-form',required=True)
    ap.add_argument('--artist-source',required=True);ap.add_argument('--artist-form',required=True)
    ap.add_argument('--out-dir',required=True)
    args=ap.parse_args();out=Path(args.out_dir);out.mkdir(parents=True,exist_ok=True)
    source_model=json.loads(Path(args.source_model).read_text());form_model=json.loads(Path(args.form_model).read_text())
    if source_model['joints']!=form_model['joints']:raise AssertionError('Frozen skeleton differs')
    for key in ['indices','joints','weights','joints8','weights8']:
        if source_model['parts'][0][key]!=form_model['parts'][0][key]:raise AssertionError('Frozen rig data differs: '+key)
    pairs={'archive':(read_glb(args.archive_source),read_glb(args.archive_form)),'artist':(read_glb(args.artist_source),read_glb(args.artist_form))}
    bind_deltas=[]
    for label,(sg,fg) in pairs.items():
        for g,model in [(sg,source_model),(fg,form_model)]:
            mp=model['parts'][0];expectedV=np.asarray(mp['positions'],dtype=np.float64).reshape(-1,3);expectedF=np.asarray(mp['indices'],dtype=np.int64).reshape(-1,3);expectedJ=np.asarray(mp['joints8'],dtype=np.int64).reshape(-1,8);expectedW=np.asarray(mp['weights8'],dtype=np.float64).reshape(-1,8)
            if g['V'].shape!=expectedV.shape or not np.allclose(g['V'],expectedV,atol=1e-6):raise AssertionError('GLB geometry does not match frozen model: '+g['path'])
            if not np.array_equal(g['F'],expectedF) or not np.array_equal(g['j'],expectedJ) or not np.allclose(g['w'],expectedW,atol=1e-6):raise AssertionError('GLB topology/weights do not match frozen model: '+g['path'])
            Pcheck=np.asarray([x['position'] for x in model['joints']],dtype=np.float64);expected=np.repeat(np.eye(4)[None,:,:],len(Pcheck),axis=0);expected[:,:3,3]=-Pcheck
            delta=float(np.max(np.abs(g['ibm']-expected)));bind_deltas.append(delta)
            if delta>1e-6:raise AssertionError('Inverse bind matrices changed: '+g['path']+' delta='+str(delta))
    bind_skin_deltas=[];bind_joint_deltas=[]
    for label,(sg,fg) in pairs.items():
        for g,model in [(sg,source_model),(fg,form_model)]:
            Pcheck=np.asarray([x['position'] for x in model['joints']],dtype=np.float64)
            mats,trans,world_positions=bind_pose_transforms(g,Pcheck)
            joint_delta=float(np.max(np.linalg.norm(world_positions-Pcheck,axis=1)));bind_joint_deltas.append(joint_delta)
            if joint_delta>1e-6:raise AssertionError('GLB rest joint hierarchy differs from frozen model: '+g['path']+' delta='+str(joint_delta))
            reconstructed=skin(g,g['V'],Pcheck,mats,trans)
            delta=float(np.max(np.linalg.norm(reconstructed-g['V'],axis=1)));bind_skin_deltas.append(delta)
            if delta>1e-6:raise AssertionError('GLB bind-pose skinning does not reproduce source geometry: '+g['path']+' delta='+str(delta))
    phases=np.linspace(0,1,193);results={};raw_arrays={};collision_rows=[];collision_arrays={};contact_rows=[];root_rows=[]
    for label,(sg,fg) in pairs.items():
        results[label]={}
        for action in ['idle','walk']:
            results[label][action]={}
            for model_name,g,model in [('source',sg,source_model),('formII',fg,form_model)]:
                summary,states,raw=summarize_motion(g,model,action,model_name,label,phases)
                results[label][action][model_name]=summary
                raw_arrays[label+'_'+action+'_'+model_name]=raw
                with (out/(label+'-'+action+'-'+model_name+'-edge-states.csv')).open('w',newline='') as f:
                    w=csv.writer(f);w.writerow(['phase','maxStretch','p95','collapsedEdges','edgesOver1_6','transitionsP95','pelvisHipsP95'])
                    for x in states:w.writerow([x['phase'],x['max'],x['p95'],x['collapsed'],x['over16'],x['regions'].get('transitions',{}).get('p95',0),x['regions'].get('pelvis-hips',{}).get('p95',0)])
                crows,cpairs=collision_audit(g,model,action,phases,label,model_name)
                collision_rows.extend(crows);collision_arrays.update(cpairs)
        if label=='artist':
            for model_name,g,model in [('source',sg,source_model),('formII',fg,form_model)]:
                c,rows,root=contact_audit(g,model,phases)
                results[label]['walk'][model_name]['contact']=c
                contact_rows.extend([{'model':model_name,**x} for x in rows])
                if model_name=='source':root_rows=root
    artist_idle=results['artist']['idle'];artist_walk=results['artist']['walk']
    idle_collision=max(x['pairs'] for x in collision_rows if x['set']=='artist' and x['clip']=='idle')
    walk_collision=max(x['pairs'] for x in collision_rows if x['set']=='artist' and x['clip']=='walk')
    idle_pass=all(artist_idle[m]['deformationPass'] for m in artist_idle) and idle_collision==0
    walk_pass=all(artist_walk[m]['deformationPass'] and artist_walk[m]['contact']['pass'] for m in artist_walk) and walk_collision==0
    root_track=pairs['artist'][0]['clips']['walk']['translations']
    root_node=pairs['artist'][0]['joint_nodes'][0]
    root_motion= root_node in root_track
    if root_motion:
        ts,vals=root_track[root_node];travel=(vals[-1]-vals[0]).tolist();duration=pairs['artist'][0]['clips']['walk']['duration']
    else:travel=[0,0,0];duration=pairs['artist'][0]['clips']['walk']['duration']
    report={
      'schema':'artist-directed-motion-audit-v1','sampleCountPerClip':193,'sampleCountAcrossIdleWalkPerModel':386,
      'rig':{'jointCount':163,'skeletonExact':True,'weightsExact':True,'anatomyChanged':False,'weightsChanged':False,'inverseBindMatricesValidated':max(bind_deltas)<=1e-6,'maxInverseBindMatrixDelta':max(bind_deltas),'bindPoseSkinningMaxDelta':max(bind_skin_deltas),'bindPoseJointPositionMaxDelta':max(bind_joint_deltas)},
      'clips':results,
      'artistQualification':{'idle':{'pass':idle_pass,'collisionPairsMax':idle_collision},'walk':{'pass':walk_pass,'collisionPairsMax':walk_collision},'overall':idle_pass and walk_pass},
      'rootMotion':{'present':root_motion,'translationMeters':travel,'horizontalTravelMeters':float(np.linalg.norm(np.asarray(travel)[[0,2]])),'durationSeconds':duration,'averageSpeedMetersPerSecond':float(np.linalg.norm(np.asarray(travel)[[0,2]])/duration),'worldSpaceContactEvaluated':True},
      'contactPhases':{'heel':[0,.12],'flat':[.12,.46],'toe':[.46,.58],'swing':[.58,1.0],'stanceDuty':.58},
      'collisionChecks':{'count':len(collision_rows),'archiveCount':sum(x['set']=='archive' for x in collision_rows),'artistCount':sum(x['set']=='artist' for x in collision_rows),'phases':[0,.125,.25,.5,.75,.875,1]},
      'archiveBaseline':{'sourceWalkMaxStretch':results['archive']['walk']['source']['maxStretch'],'sourceWalkMaxRegionalP95':results['archive']['walk']['source']['maxRegionalP95'],'sourceWalkCollapsedEdges':results['archive']['walk']['source']['maxCollapsedEdges']},
      'extendedAudit':{'requiredStates':866,'performed':False,'reason':'The 193-state initial stage is complete; the 866-state extended audit is deferred until the owner reviews the motion evidence.'},
      'humanArtReview':{'required':True,'status':'pending-owner-review','targetScore':8},
      'productionAdmission':False,'mergeAllowed':False,'gameChanges':0,'clothingStarted':False
    }
    # Evidence-based blockers, kept explicit even though the research workflow itself is green.
    blockers=[]
    for model_name in ['source','formII']:
        idle=artist_idle[model_name]
        walk=artist_walk[model_name]
        if not idle['deformationPass']:
            blockers.append({'clip':'idle','model':model_name,'type':'deformation','maxStretch':idle['maxStretch'],'maxRegionalP95':idle['maxRegionalP95'],'collapsedEdges':idle['maxCollapsedEdges']})
        if not walk['deformationPass']:
            blockers.append({'clip':'walk','model':model_name,'type':'deformation','maxStretch':walk['maxStretch'],'maxRegionalP95':walk['maxRegionalP95'],'collapsedEdges':walk['maxCollapsedEdges']})
        if not walk['contact']['pass']:
            c=walk['contact']
            blockers.append({'clip':'walk','model':model_name,'type':'ground-contact','maxPenetrationMm':c['maxPenetrationMm'],'maxVerticalErrorMm':c['maxVerticalErrorMm'],'maxSlipMm':c['maxSlipMm']})
        if walk['specificEdges'].get('4374-10995',{}).get('maxRatio',0)>1.6:
            blockers.append({'clip':'walk','model':model_name,'type':'spine05-hip-edge','edge':'4374-10995','measurement':walk['specificEdges']['4374-10995']})
    if idle_collision:blockers.append({'clip':'idle','type':'self-intersection','maxPairs':idle_collision})
    if walk_collision:blockers.append({'clip':'walk','type':'self-intersection','maxPairs':walk_collision})
    report['blockers']=blockers
    (out/'audit-report.json').write_text(json.dumps(report,indent=2))
    (out/'contact-trajectories.json').write_text(json.dumps(contact_rows,indent=2))
    (out/'root-trajectory.json').write_text(json.dumps(root_rows,indent=2))
    (out/'collision-rows.json').write_text(json.dumps(collision_rows,indent=2))
    np.savez_compressed(out/'raw-edge-strain.npz',phases=phases,**raw_arrays)
    np.savez_compressed(out/'raw-collision-pairs.npz',**collision_arrays)
    (out/'edge-strain-summary.json').write_text(json.dumps({k:{a:{m:{'maxStretch':v['maxStretch'],'maxRegionalP95':v['maxRegionalP95'],'maxCollapsedEdges':v['maxCollapsedEdges'],'maxEdgesOver1_6':v['maxEdgesOver1_6'],'specificEdges':v['specificEdges']} for m,v in val.items()} for a,val in clip.items()} for k,clip in results.items()},indent=2))
    print(json.dumps({'qualification':report['artistQualification'],'rootMotion':report['rootMotion'],'blockers':len(blockers),'samplesPerClip':193,'collisionChecks':len(collision_rows)},indent=2))

if __name__=='__main__':main()
