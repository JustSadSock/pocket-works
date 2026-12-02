import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {poseFrom,deform,quat,qmul,rotate,solveLegIK} from '../core.mjs';
import {glb} from '../glb.mjs';
import {weights} from '../hybrid-human.mjs';

const [sourcePath,formPath,outPath]=process.argv.slice(2);
assert(sourcePath&&formPath&&outPath,'Usage: author.mjs <makehuman-base.json> <native-model.json> <out-dir>');
const read=p=>JSON.parse(readFileSync(p,'utf8')),write=(p,v)=>writeFileSync(join(outPath,p),v),json=(p,v)=>write(p,JSON.stringify(v,null,2));
mkdirSync(outPath,{recursive:true});
const source=read(sourcePath),form=read(formPath),part=source.parts[0],formPart=form.parts[0];
assert.equal(source.joints.length,163);
assert.deepEqual(source.joints,form.joints,'The original 163-joint skeleton must remain byte-equivalent');
for(const key of ['indices','joints','weights','joints8','weights8'])assert.deepEqual(part[key],formPart[key],'Frozen skin data changed: '+key);
assert.equal(part.positions.length,formPart.positions.length);
const names=new Map(source.joints.map(j=>[j.name,j]));
const J=n=>{const j=names.get(n);if(!j)throw Error('Missing joint '+n);return j};
const I=[0,0,0,1],rad=d=>d*Math.PI/180,TAU=Math.PI*2;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),inv=q=>[-q[0],-q[1],-q[2],q[3]];
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const quantile=(values,p)=>{const s=[...values].sort((a,b)=>a-b);return s[Math.floor((s.length-1)*p)]};
const mean=(ids,positions)=>[0,1,2].map(k=>ids.reduce((s,i)=>s+positions[i*3+k],0)/ids.length);
const STRIDE=.72,DURATION=1.0,DUTY=.58,HEEL_END=.12,TOE_START=.46,CLEARANCE=.075,HEEL_FORWARD=.18,HEEL_PITCH=-8.5,TOE_PITCH=11.5,KEYS=97,MAX_SOLE_PROJECTION=.010;
const rootOffsetAt=p=>[.008*Math.sin(TAU*p),-.028-.008*(1-Math.cos(TAU*p))/2,STRIDE*p];
const rootRotation=p=>quat([0,1,0],rad(2.6)*Math.sin(TAU*p));

function makeMarkers(mesh,side){
 const pos=mesh.positions,n=pos.length/3,foot=J('foot.'+side),footId=foot.id,rows=Array.from({length:n},(_,i)=>weights(mesh,i));
 const footIds=[];for(let i=0;i<n;i++)if(rows[i].reduce((s,pair)=>s+(pair[0]===footId?pair[1]:0),0)>.35)footIds.push(i);
 const footY=footIds.map(i=>pos[i*3+1]),floor=Math.min(...footY),support=footIds.filter(i=>pos[i*3+1]<=floor+.018),z=support.map(i=>pos[i*3+2]),heel=support.filter(i=>pos[i*3+2]<=quantile(z,.25)),toe=support.filter(i=>pos[i*3+2]>=quantile(z,.75));
 const toeIds=[];for(let f=1;f<=5;f++)for(let s=1;s<=3;s++){const j=names.get('toe'+f+'-'+s+'.'+side);if(j)toeIds.push(j.id)}
 const contactIds=new Set([footId,...toeIds]),bodyLow=[];for(let i=0;i<n;i++)if(pos[i*3+1]<.1)bodyLow.push(pos[i*3+1]);const bodyCut=quantile(bodyLow,.9),candidate=[];
 for(let i=0;i<n;i++){const inf=rows[i].reduce((s,pair)=>s+(contactIds.has(pair[0])?pair[1]:0),0);if(inf>.15&&pos[i*3+1]<bodyCut)candidate.push(i)}
 const low=Math.min(...candidate.map(i=>pos[i*3+1])),all=candidate.filter(i=>pos[i*3+1]<=low+.012);
 assert(heel.length>10&&toe.length>10&&all.length>30,'Insufficient '+side+' foot surface landmarks');
 const heelC=mean(heel,pos),toeC=mean(toe,pos),footP=foot.position;
 return {heel,toe,all,heelLocal:sub(heelC,footP),toeLocal:sub(toeC,footP),heelCentroid:heelC,toeCentroid:toeC};
}
const markersSource=Object.fromEntries(['L','R'].map(s=>[s,makeMarkers(part,s)]));
const markersForm=Object.fromEntries(['L','R'].map(s=>[s,makeMarkers(formPart,s)]));

function basePose(model,p,walk){
 const q=model.joints.map(()=>I.slice());
 if(walk){
  q[J('root').id]=rootRotation(p);
  const torsoYaw=-rad(1.0)*Math.sin(TAU*p);
  for(const [name,ratio] of [['spine04',.15],['spine03',.55],['spine02',.8],['spine01',1]])q[J(name).id]=quat([0,1,0],torsoYaw*ratio);
  // spine05 is intentionally held at its original rotation.
 }else{
  const breath=Math.sin(TAU*p);
  for(const [name,ratio] of [['spine04',.15],['spine03',.45],['spine02',.65],['spine01',.5]])q[J(name).id]=quat([1,0,0],rad(.45)*breath*ratio);
  q[J('neck03').id]=quat([1,0,0],rad(.25)*breath);
  q[J('head').id]=quat([1,0,0],rad(-.18)*breath);
 }
 for(const [side,sign,phase] of [['L',1,0],['R',-1,.5]]){
  const armSwing=walk?rad(13)*Math.sin(TAU*(p+phase)):0,shoulder=rad(side==='L'?.45:.47);
  q[J('shoulder01.'+side).id]=qmul(quat([1,0,0],armSwing),quat([0,0,1],-sign*shoulder));
  q[J('clavicle.'+side).id]=quat([1,0,0],walk?rad(.5)*Math.sin(TAU*(p+phase)):0);
  q[J('lowerarm01.'+side).id]=quat([1,0,0],.15+(walk ? .025*Math.sin(TAU*(p+phase)) : 0));
  q[J('lowerarm02.'+side).id]=quat([1,0,0],.04);
  q[J('wrist.'+side).id]=quat([0,1,0],sign*.06);
  for(let finger=1;finger<=5;finger++)for(const [seg,deg] of [[1,7],[2,11],[3,7]]){
   const j=names.get('finger'+finger+'-'+seg+'.'+side);if(!j)continue;
   q[j.id]=quat([1,0,0],rad(deg*(finger===1 ? .65 : 1)));
  }
 }
 return q;
}
function touchdownAnchors(side,touch){
 const off=rootOffsetAt(touch),q=basePose(source,touch,true),foot=J('foot.'+side),w=poseFrom(source,q),heelQ=quat([1,0,0],rad(HEEL_PITCH));
 const heel=add(add(w[foot.id].p,off),rotate(heelQ,markersSource[side].heelLocal));heel[2]+=HEEL_FORWARD;heel[1]=0;
 const toe=add(heel,sub(markersSource[side].toeLocal,markersSource[side].heelLocal));toe[1]=0;
 return {heel,toe};
}
function setFootWorldRotation(model,q,side,worldQ){
 const foot=J('foot.'+side),w=poseFrom(model,q),parent=w[foot.parent].q;
 q[foot.id]=qmul(inv(parent),worldQ);
}
function soleMinimum(model,marker,side,q,off){
 const world=poseFrom(model,q).map(v=>({...v,p:add(v.p,off)})),posed=deform(model,model.parts[0],world);
 let min=Infinity;for(const i of marker[side].all)min=Math.min(min,posed[i][1]);return min;
}
function idleFrames(){
 const rotations=[];
 for(let i=0;i<KEYS;i++){const p=i/(KEYS-1);rotations.push(basePose(source,p,false))}
 rotations[KEYS-1]=rotations[0].map(q=>q.slice());
 return rotations;
}
function walkFrames(){
 const rotations=[],offsets=[],diagnostics=[];
 for(let i=0;i<KEYS;i++){
  const p=i/(KEYS-1),off=rootOffsetAt(p),q=basePose(source,p,true);
  for(const [side,sidePhase] of [['L',0],['R',.5]]){
   const raw=p+sidePhase,u=raw-Math.floor(raw),touch=Math.floor(raw)-sidePhase,anchor=touchdownAnchors(side,touch);
   let theta,targetWorld,active=[];
   if(u<HEEL_END){
    theta=rad(HEEL_PITCH)*(1-smooth(u/HEEL_END));targetWorld=sub(anchor.heel,rotate(quat([1,0,0],theta),markersSource[side].heelLocal));active=['heel'];
   }else if(u<TOE_START){
    theta=0;const fq=I,t1=sub(anchor.heel,rotate(fq,markersSource[side].heelLocal)),t2=sub(anchor.toe,rotate(fq,markersSource[side].toeLocal));targetWorld=mul(add(t1,t2),.5);active=['heel','toe'];
   }else if(u<DUTY){
    theta=rad(TOE_PITCH)*smooth((u-TOE_START)/(DUTY-TOE_START));targetWorld=sub(anchor.toe,rotate(quat([1,0,0],theta),markersSource[side].toeLocal));active=['toe'];
   }else{
    const v=(u-DUTY)/(1-DUTY),sv=smooth(v),toeQ=quat([1,0,0],rad(TOE_PITCH));
    theta=rad(TOE_PITCH)*(1-sv)+rad(HEEL_PITCH)*sv;
    const heelStart=sub(anchor.toe,rotate(toeQ,sub(markersSource[side].toeLocal,markersSource[side].heelLocal))),next=touchdownAnchors(side,touch+1).heel;
    const marker=add(mul(heelStart,1-sv),mul(next,sv));marker[1]+=CLEARANCE*Math.sin(Math.PI*v)**2;
    targetWorld=sub(marker,rotate(quat([1,0,0],theta),markersSource[side].heelLocal));
   }
   const footQ=quat([1,0,0],theta);
   let targetLocal=sub(targetWorld,off),reach=solveLegIK(source,q,side,targetLocal);
   setFootWorldRotation(source,q,side,footQ);
   const minY=Math.min(soleMinimum(source,markersSource,side,q,off),soleMinimum(form,markersForm,side,q,off)),desiredMin=active.length?0:.003,projectionRequired=Math.max(0,desiredMin-minY),projectionApplied=Math.min(projectionRequired,MAX_SOLE_PROJECTION);
   if(projectionApplied>.0005){targetLocal[1]+=projectionApplied;reach=solveLegIK(source,q,side,targetLocal);setFootWorldRotation(source,q,side,footQ)}
   diagnostics.push({phase:p,side,localPhase:u,active,footPitchDeg:theta*180/Math.PI,reachDeficitMm:Math.max(0,reach)*1000,soleProjectionRequiredMm:projectionRequired*1000,soleProjectionAppliedMm:projectionApplied*1000,projectionCapExceeded:projectionRequired>MAX_SOLE_PROJECTION+1e-9});
  }
  rotations.push(q);offsets.push(off);
 }
 rotations[KEYS-1]=rotations[0].map(q=>q.slice());
 offsets[KEYS-1]=[offsets[0][0],offsets[0][1],offsets[0][2]+STRIDE];
 return {rotations,offsets,diagnostics};
}
const idle=idleFrames(),walk=walkFrames();
const rootTravel=walk.offsets.at(-1).map((v,i)=>v-walk.offsets[0][i]);
const maxReach=Math.max(...walk.diagnostics.map(x=>x.reachDeficitMm)),maxProjectionRequired=Math.max(...walk.diagnostics.map(x=>x.soleProjectionRequiredMm)),maxProjectionApplied=Math.max(...walk.diagnostics.map(x=>x.soleProjectionAppliedMm)),projectionCapExceededKeys=walk.diagnostics.filter(x=>x.projectionCapExceeded).length;
function candidate(model){
 const m=structuredClone(model);m.spec={...m.spec,actions:['idle','walk'],idleDuration:4.8,walkDuration:DURATION,motionRevision:'artist-directed-v1.1',gaitStride:STRIDE,gaitDuty:DUTY,swingHeight:CLEARANCE,groundY:0};
 m.sampledIdle={rotations:idle};m.sampledWalk={rotations:walk.rotations,offsets:walk.offsets};
 m.contacts=['L','R'].flatMap(side=>[{joint:J('foot.'+side).id,phase:0,local:markersSource[side].heelLocal,role:'heel',groundY:0},{joint:J('foot.'+side).id,phase:TOE_START,local:markersSource[side].toeLocal,role:'toe',groundY:0}]);
 m.approval='research-candidate';return m;
}
const sourceCandidate=candidate(source),formCandidate=candidate(form);
write('artist-source.glb',glb(sourceCandidate));write('artist-form-ii.glb',glb(formCandidate));
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const recipe={
 id:'artist-directed-motion-v1.1',scope:'frozen 163-joint MakeHuman rig; no anatomy, weight, skeleton or inverse-bind edits',
 idle:{durationSeconds:4.8,controlKeys:KEYS,breathingCycles:1,shoulderAdductionDegrees:{left:25.78,right:26.93},elbowFlexDegrees:8.6,fingerCurlDegrees:[7,11,7],rootMotion:false},
 walk:{durationSeconds:DURATION,controlKeys:KEYS,strideMeters:STRIDE,stepLengthMeters:STRIDE/2,speedMetersPerSecond:STRIDE/DURATION,stanceDuty:DUTY,heelPhase:[0,HEEL_END],flatPhase:[HEEL_END,TOE_START],toePhase:[TOE_START,DUTY],swingPhase:[DUTY,1],heelStrikePitchDegrees:HEEL_PITCH,toeOffPitchDegrees:TOE_PITCH,swingClearanceMeters:CLEARANCE,heelForwardOffsetMeters:HEEL_FORWARD,armSwingDegrees:13,pelvisYawDegrees:2.6,spine05Rotation:'unchanged rest rotation',rootMotionMeters:rootTravel},
 contact:{landmarks:'actual foot-weighted mesh vertices; heel/toe centroids; full low sole vertices for penetration',worldCoordinates:true,verticalProjection:'one geometry-derived correction per authored key, capped at 10 mm; required and applied values are recorded, and cap exceedance remains visible to the contact gate',projectionLimitMm:MAX_SOLE_PROJECTION*1000,maxProjectionRequiredMm:maxProjectionRequired,maxProjectionAppliedMm:maxProjectionApplied,projectionCapExceededKeys},
 authoring:{operations:['poseFrom','quat','qmul','rotate','deform','existing Contact IKv2 two-bone solveLegIK','native glb exporter','existing sampledWalk cyclic interpolation and exact seam closure'],newAnimationEngine:false,weightChanges:0,anatomyChanges:0,iterationBudget:'one authored recipe plus one geometry-derived contact projection capped at 10 mm; no coefficient search'},
 qualification:{humanArtReviewRequired:true,extendedAuditRequiredStates:866,extendedAuditRun:false,productionAdmission:false}
};
json('artist-motion-recipe.json',recipe);
json('artist-motion-keys.json',{keyCount:KEYS,idleRotations:idle,walkRotations:walk.rotations,walkRootOffsets:walk.offsets});
json('artist-authoring-diagnostics.json',{maxReachDeficitMm:maxReach,maxSoleProjectionRequiredMm:maxProjectionRequired,maxSoleProjectionAppliedMm:maxProjectionApplied,projectionLimitMm:MAX_SOLE_PROJECTION*1000,projectionCapExceededKeys,rootTravelMeters:rootTravel,walkKeyDiagnostics:walk.diagnostics,sourceRigSha256:sha(source.joints),formIIRigSha256:sha(form.joints),sourceWeightsSha256:sha({joints8:part.joints8,weights8:part.weights8}),formIIWeightsSha256:sha({joints8:formPart.joints8,weights8:formPart.weights8}),frozenRigExact:true,frozenWeightsExact:true,sourceVertices:part.positions.length/3,formIIVertices:formPart.positions.length/3,sourceTriangles:part.indices.length/3,formIITriangles:formPart.indices.length/3});
console.log(JSON.stringify({sourceGlbBytes:readFileSync(join(outPath,'artist-source.glb')).length,formIIGlbBytes:readFileSync(join(outPath,'artist-form-ii.glb')).length,keyCount:KEYS,maxReachDeficitMm:maxReach,maxSoleProjectionRequiredMm:maxProjectionRequired,maxSoleProjectionAppliedMm:maxProjectionApplied,projectionLimitMm:MAX_SOLE_PROJECTION*1000,projectionCapExceededKeys,rootTravelMeters:rootTravel},null,2));
