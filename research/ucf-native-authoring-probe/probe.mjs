import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import validator from 'gltf-validator';
import {chromium} from 'playwright';
import {part, push, normals} from '../../tools/character-forge/hybrid-human.mjs';
import {authoredPatch, validateGeometry} from '../../tools/character-forge/authored-surface.mjs';
import {glb, inspectGLB} from '../../tools/character-forge/glb.mjs';
import {preview} from '../../tools/character-forge/preview.mjs';
import {pose, deform} from '../../tools/character-forge/core.mjs';

const OUT = process.argv[2] || 'quality-artifacts/ucf-native-authoring-probe';
mkdirSync(OUT, {recursive:true});
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
const lerp=(a,b,t)=>add(mul(a,1-t),mul(b,t));
const hash=b=>createHash('sha256').update(b).digest('hex');

function createModel(){
  const model={
    spec:{
      version:1, recipe:'tideglass-lantern-crab', family:'crustacean',
      style:'low-poly', seed:20261203, morphology:{height:.34},
      actions:['idle','walk'], walkDuration:1.12, idleDuration:3.6,
      budget:{maxTriangles:6000,maxJoints:40,maxBytes:2000000},
      format:'glb', provenance:[{author:'Pocket Works',license:'original',origin:'Native procedural feasibility probe'}]
    },
    joints:[], parts:[], contacts:[], sockets:[],
    components:[{name:'Siltglass Lantern Crab',family:'crustacean',template:'independent-native-procedural-v1'}],
    approval:'unreviewed'
  };
  function joint(name,parent,position,role,axis=[1,0,0],limitDegrees=65){
    assert.ok(parent<model.joints.length,'parent must precede child: '+name);
    const id=model.joints.length;
    model.joints.push({
      id,name,parent,position:position.slice(),
      local:parent<0?position.slice():sub(position,model.joints[parent].position),
      role,axis:unit(axis),limitDegrees
    });
    return id;
  }
  function addPart(p){normals(p);model.parts.push(p);return p}
  function ellipsoid(name,color,center,radii,bone,sides=12,latitudes=8){
    const p=part(name,color,'body'),rings=[];
    const top=push(p,[center[0],center[1]+radii[1],center[2]],[[bone,1]]);
    for(let r=1;r<latitudes;r++){
      const theta=Math.PI*r/latitudes,row=[];
      for(let k=0;k<sides;k++){
        const phi=2*Math.PI*k/sides,st=Math.sin(theta);
        row.push(push(p,[
          center[0]+radii[0]*st*Math.cos(phi),
          center[1]+radii[1]*Math.cos(theta),
          center[2]+radii[2]*st*Math.sin(phi)
        ],[[bone,1]]));
      }
      rings.push(row);
    }
    const bottom=push(p,[center[0],center[1]-radii[1],center[2]],[[bone,1]]);
    for(let k=0;k<sides;k++)p.indices.push(top,rings[0][(k+1)%sides],rings[0][k]);
    for(let r=0;r<rings.length-1;r++)for(let k=0;k<sides;k++){
      const a=rings[r][k],b=rings[r][(k+1)%sides],c=rings[r+1][k],d=rings[r+1][(k+1)%sides];
      p.indices.push(a,b,c,b,d,c);
    }
    const last=rings[rings.length-1];
    for(let k=0;k<sides;k++)p.indices.push(last[k],last[(k+1)%sides],bottom);
    return addPart(p);
  }
  function tube(name,color,points,radii,weightRows,sides=8,component='body'){
    const p=part(name,color,component),rings=[];
    let priorU=null;
    for(let i=0;i<points.length;i++){
      const tangent=unit(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]));
      let u;
      if(priorU){
        const projected=sub(priorU,mul(tangent,dot(priorU,tangent)));
        u=Math.hypot(...projected)>.00001?unit(projected):null;
      }
      if(!u)u=unit(cross(Math.abs(tangent[1])>.92?[0,0,1]:[0,1,0],tangent));
      const v=unit(cross(tangent,u));priorU=u;
      const row=[];
      for(let k=0;k<sides;k++){
        const a=2*Math.PI*k/sides;
        row.push(push(p,add(points[i],add(mul(u,radii[i]*Math.cos(a)),mul(v,radii[i]*Math.sin(a)))),weightRows[i]));
      }
      rings.push(row);
    }
    for(let r=0;r<rings.length-1;r++)for(let k=0;k<sides;k++){
      const a=rings[r][k],b=rings[r][(k+1)%sides],c=rings[r+1][k],d=rings[r+1][(k+1)%sides];
      p.indices.push(a,b,c,b,d,c);
    }
    const start=push(p,points[0],weightRows[0]),end=push(p,points.at(-1),weightRows.at(-1));
    for(let k=0;k<sides;k++){
      p.indices.push(start,rings[0][(k+1)%sides],rings[0][k]);
      p.indices.push(end,rings.at(-1)[k],rings.at(-1)[(k+1)%sides]);
    }
    return addPart(p);
  }

  const root=joint('root',-1,[0,.115,0],'root');
  const thorax=joint('thorax',root,[0,.135,0],'spine',[1,0,0],22);
  const shell=joint('carapace',thorax,[0,.19,-.02],'shell');
  const abdomen=joint('abdomen',thorax,[0,.11,-.13],'abdomen',[1,0,0],30);
  const head=joint('cephalon',thorax,[0,.16,.145],'head',[0,1,0],40);

  ellipsoid('ventral body',[.19,.27,.24],[0,.115,-.005],[.112,.044,.155],thorax);
  ellipsoid('dorsal carapace',[.075,.19,.17],[0,.19,-.02],[.16,.072,.19],shell,16,10);
  ellipsoid('segmented abdomen',[.16,.23,.20],[0,.105,-.135],[.082,.035,.066],abdomen);
  ellipsoid('front cephalon',[.20,.30,.25],[0,.16,.145],[.069,.047,.064],head);
  for(const s of [-1,1]){
    const side=s<0?'L':'R';
    ellipsoid('amber eye '+side,[.92,.57,.19],[s*.043,.195,.191],[.014,.014,.013],head,10,6);
    ellipsoid('dark pupil '+side,[.025,.035,.028],[s*.045,.195,.202],[.006,.007,.005],head,8,6);
  }

  // Authored, double-sided ventral lantern membrane. The generic surface API
  // supplies thickness and paired inner/outer topology; the recipe supplies
  // only the sampled shape, outward direction and semantic joint weights.
  const lantern=authoredPatch({
    name:'ventral lantern membrane',color:[.055,.39,.31],
    material:{metallic:.06,roughness:.48},rows:6,columns:16,
    thickness:.0025,host:'thorax-abdomen',region:'ventral-lantern',closedColumns:true,
    sample:(t,u)=>{
      const a=2*Math.PI*u,taper=.62+.38*Math.sin(Math.PI*t);
      const blend=.18+.64*t,z=-.12+.205*t;
      return {
        position:[.033*taper*Math.cos(a),.083+.011*taper*Math.sin(a),z],
        outward:unit([Math.cos(a),Math.sin(a),0]),
        weights:[[thorax,1-blend],[abdomen,blend]]
      };
    }
  });
  model.parts.push(lantern);

  // Six independently articulated walking legs: coxa, knee and tarsus.
  const legRows=[
    {label:'front',z:.078,kz:.034,fz:.064},
    {label:'middle',z:-.012,kz:0,fz:0},
    {label:'hind',z:-.105,kz:-.020,fz:-.054}
  ];
  for(const sideSign of [-1,1]){
    const side=sideSign<0?'L':'R';
    for(const row of legRows){
      const coxaPos=[sideSign*.092,.13,row.z];
      const kneePos=[sideSign*.155,.079,row.z+row.kz];
      const footPos=[sideSign*.218,.025,row.z+row.fz];
      const coxa=joint('leg.'+side+'.'+row.label+'.coxa',thorax,coxaPos,'leg.upper',[0,0,1],48);
      const knee=joint('leg.'+side+'.'+row.label+'.knee',coxa,kneePos,'leg.lower',[1,0,0],78);
      const foot=joint('leg.'+side+'.'+row.label+'.tarsus',knee,footPos,'foot',[1,0,0],42);
      const points=[
        coxaPos,lerp(coxaPos,kneePos,.48),kneePos,
        lerp(kneePos,footPos,.52),footPos
      ];
      const ws=[
        [[coxa,1]],
        [[coxa,.68],[knee,.32]],
        [[coxa,.18],[knee,.82]],
        [[knee,.56],[foot,.44]],
        [[foot,1]]
      ];
      tube('walking leg '+side+' '+row.label,[.105,.16,.15],points,[.018,.016,.012,.009,.006],ws,8);
      ellipsoid('tarsal pad '+side+' '+row.label,[.13,.19,.17],footPos,[.013,.008,.018],foot,8,6);
      model.contacts.push({joint:foot,role:'sole',local:[0,-.008,.006],phase:sideSign<0?0:.5});
    }
  }

  // Paired sensory antennae, with their own two-joint chains.
  for(const s of [-1,1]){
    const side=s<0?'L':'R',basePos=[s*.034,.19,.198],tipPos=[s*.074,.247,.292];
    const base=joint('antenna.'+side+'.base',head,basePos,'tail',[0,1,0],32);
    const tip=joint('antenna.'+side+'.tip',base,tipPos,'tail',[0,1,0],36);
    tube('antenna '+side,[.46,.31,.14],[basePos,lerp(basePos,tipPos,.52),tipPos],
      [.006,.004,.002],[[[base,1]],[[base,.48],[tip,.52]],[[tip,1]]],8);
    ellipsoid('antenna bead '+side,[.78,.49,.16],tipPos,[.006,.006,.006],tip,8,6);
  }

  // Two articulated chelae, each with a main finger and opposing thumb.
  for(const s of [-1,1]){
    const side=s<0?'L':'R',basePos=[s*.067,.125,.19],tipPos=[s*.127,.087,.275],thumbPos=[s*.145,.119,.244];
    const base=joint('chela.'+side+'.base',head,basePos,'arm.upper',[0,0,1],42);
    const tip=joint('chela.'+side+'.finger',base,tipPos,'arm.lower',[0,0,1],58);
    const thumb=joint('chela.'+side+'.thumb',base,thumbPos,'arm.lower',[0,0,1],58);
    tube('chela '+side+' main finger',[.16,.24,.21],[basePos,lerp(basePos,tipPos,.55),tipPos],
      [.014,.009,.003],[[[base,1]],[[base,.45],[tip,.55]],[[tip,1]]],8);
    tube('chela '+side+' opposing finger',[.16,.24,.21],[basePos,lerp(basePos,thumbPos,.55),thumbPos],
      [.010,.006,.0025],[[[base,1]],[[base,.45],[thumb,.55]],[[thumb,1]]],8);
  }

  // Fine dorsal ridges follow the ellipsoidal carapace; no imported assets.
  for(const x of [-.052,0,.052]){
    const zValues=[-.145,-.09,-.02,.05,.105];
    const points=zValues.map(z=>{
      const nx=x/.16,nz=(z+.02)/.19;
      const dome=Math.sqrt(Math.max(.04,1-nx*nx-nz*nz));
      return [x,.19+.072*dome+.001,z];
    });
    tube('carapace ridge '+x,[.48,.34,.18],points,[.0024,.0024,.0021,.0018,.0013],
      points.map(()=>[[shell,1]]),6);
  }

  model.sockets.push({name:'lantern-core',joint:abdomen,local:[0,-.018,0],role:'light-source'});
  model.statistics={
    vertices:model.parts.reduce((n,p)=>n+p.positions.length/3,0),
    triangleCount:model.parts.reduce((n,p)=>n+p.indices.length/3,0),
    joints:model.joints.length
  };
  return model;
}

function auditWeights(model){
  let maxInfluences=0,maxSumError=0,minPositiveWeight=1,rows=0;
  for(const p of model.parts){
    const count=p.positions.length/3;
    assert.equal(p.joints.length,count*4,p.name+' JOINTS_0 length');
    assert.equal(p.weights.length,count*4,p.name+' WEIGHTS_0 length');
    assert.equal(p.joints8.length,count*8,p.name+' JOINTS_1 source length');
    assert.equal(p.weights8.length,count*8,p.name+' WEIGHTS_1 source length');
    for(let i=0;i<count;i++){
      const ids=p.joints8.slice(i*8,i*8+8),ws=p.weights8.slice(i*8,i*8+8);
      let sum=0,active=new Set(),n=0;
      for(let k=0;k<8;k++){
        assert.ok(Number.isInteger(ids[k])&&ids[k]>=0&&ids[k]<model.joints.length,p.name+' invalid joint index');
        assert.ok(Number.isFinite(ws[k])&&ws[k]>=0,p.name+' invalid weight');
        sum+=ws[k];
        if(ws[k]>1e-8){assert.ok(!active.has(ids[k]),p.name+' duplicate positive joint');active.add(ids[k]);n++;minPositiveWeight=Math.min(minPositiveWeight,ws[k]);}
      }
      maxInfluences=Math.max(maxInfluences,n);
      maxSumError=Math.max(maxSumError,Math.abs(sum-1));
      assert.ok(Math.abs(sum-1)<1e-6,p.name+' unnormalized weights');
      rows++;
    }
  }
  return {vertexRows:rows,maxInfluences,maxWeightSumError:maxSumError,minPositiveWeight};
}

function auditHierarchy(model){
  for(let i=0;i<model.joints.length;i++){
    const j=model.joints[i];
    assert.equal(j.id,i);
    assert.ok(j.parent<i,'parent order invalid at '+j.name);
    assert.ok(j.position.every(Number.isFinite)&&j.local.every(Number.isFinite));
    if(j.parent>=0){
      const expected=sub(j.position,model.joints[j.parent].position);
      assert.ok(Math.hypot(...sub(expected,j.local))<1e-9,'local bind offset mismatch '+j.name);
    }
  }
  return {
    jointCount:model.joints.length,
    roots:model.joints.filter(j=>j.parent<0).map(j=>j.name),
    maxDepth:Math.max(...model.joints.map(j=>{let d=0,p=j.parent;while(p>=0){d++;p=model.joints[p].parent}return d;})),
    roles:[...new Set(model.joints.map(j=>j.role))].sort()
  };
}

function printB64(label,buffer){
  console.log('UCF_'+label+'_B64_BEGIN');
  const s=buffer.toString('base64');
  for(let i=0;i<s.length;i+=76)console.log(s.slice(i,i+76));
  console.log('UCF_'+label+'_B64_END');
}

const model=createModel(),repeat=createModel();
validateGeometry(model);
const hierarchy=auditHierarchy(model),weights=auditWeights(model);
assert.deepEqual(model,repeat,'model construction is not deterministic');
const binary=glb(model),binaryRepeat=glb(repeat);
assert.deepEqual(binary,binaryRepeat,'GLB export is not deterministic');
const doc=inspectGLB(binary);
assert.equal(doc.asset.version,'2.0');
assert.equal(doc.skins[0].joints.length,model.joints.length);
assert.equal(doc.meshes[0].primitives.length,model.parts.length);
assert.equal(doc.animations.length,model.spec.actions.length);
assert.ok(model.statistics.triangleCount<=model.spec.budget.maxTriangles);
assert.ok(model.joints.length<=model.spec.budget.maxJoints);
assert.ok(binary.length<=model.spec.budget.maxBytes);
for(const action of model.spec.actions){
  for(let i=0;i<=24;i++){
    const world=pose(model,action,i/24);
    for(const p of model.parts)assert.ok(deform(model,p,world).flat().every(Number.isFinite),'nonfinite posed geometry '+action);
  }
}
const khronos=await validator.validateBytes(new Uint8Array(binary),{uri:'tideglass-lantern-crab.glb'});
assert.equal(khronos.issues.numErrors,0,'Khronos GLB validation errors');

const idle=preview(model,{action:'idle',phase:0,view:'three-quarter',width:1024,height:768});
const front=preview(model,{action:'idle',phase:0,view:'front',width:1024,height:768});
const rig=preview(model,{action:'walk',phase:.18,view:'three-quarter',width:1024,height:768,skeleton:true});
const idleAgain=preview(repeat,{action:'idle',phase:0,view:'three-quarter',width:1024,height:768});
assert.equal(idle.svg,idleAgain.svg,'preview is not deterministic');
writeFileSync(join(OUT,'tideglass-lantern-crab.glb'),binary);
writeFileSync(join(OUT,'tideglass-lantern-crab-three-quarter.svg'),idle.svg);
writeFileSync(join(OUT,'tideglass-lantern-crab-front.svg'),front.svg);
writeFileSync(join(OUT,'tideglass-lantern-crab-skeleton.svg'),rig.svg);

const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
  const page=await browser.newPage({viewport:{width:1024,height:768},deviceScaleFactor:1});
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:1024px;height:768px;background:#dedbd0;overflow:hidden}</style></head><body>'+idle.svg+'</body></html>');
  await page.screenshot({path:join(OUT,'tideglass-lantern-crab.png')});
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:1024px;height:768px;background:#dedbd0;overflow:hidden}</style></head><body>'+rig.svg+'</body></html>');
  await page.screenshot({path:join(OUT,'tideglass-lantern-crab-skeleton.png')});
}finally{await browser.close()}

const pngBytes=readFileSync(join(OUT,'tideglass-lantern-crab.png'));
const report={
  status:'PASS — native feasibility probe only',
  resource:'Siltglass Lantern Crab',
  description:'Small original crustacean-like creature with a domed carapace, six articulated walking legs, paired chelae, sensory antennae and a double-sided ventral lantern membrane.',
  sourceApis:{
    hybridHuman:'part(), push(), normals()',
    authoredSurface:'authoredPatch(), validateGeometry()',
    glb:'glb(), inspectGLB()',
    preview:'preview()'
  },
  geometry:model.statistics,
  rig:hierarchy,
  skinWeights:weights,
  determinism:{modelDeepEqual:true,glbByteIdentical:true,previewSvgIdentical:true},
  glb:{
    bytes:binary.length,sha256:hash(binary),
    version:doc.asset.version,skinJoints:doc.skins[0].joints.length,
    meshPrimitives:doc.meshes[0].primitives.length,animations:doc.animations.map(a=>a.name),
    khronos:{errors:khronos.issues.numErrors,warnings:khronos.issues.numWarnings,infos:khronos.issues.numInfos,
      messages:khronos.issues.messages.map(m=>({code:m.code,severity:m.severity,message:m.message}))}
  },
  visual:{
    pngBytes:pngBytes.length,pngSha256:hash(pngBytes),
    views:['three-quarter idle','front idle','three-quarter walk with skeleton overlay']
  },
  budget:{maxTriangles:model.spec.budget.maxTriangles,maxJoints:model.spec.budget.maxJoints,maxBytes:model.spec.budget.maxBytes,passed:true},
  scope:'No Blender, no external generator, no Core edits, no Human Form II/legacy GLB/rig/animation edits. This proves one manually authored custom model through existing low-level surfaces; it is not a general custom-species builder or artistic acceptance.'
};
writeFileSync(join(OUT,'native-authoring-report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
printB64('GLB',binary);
printB64('PREVIEW_PNG',pngBytes);
