import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {surfaceBinder,bindTrim} from '../../tools/character-forge/surface-binding.mjs';
import {pose,deform} from '../../tools/character-forge/core.mjs';
import {weights} from '../../tools/character-forge/hybrid-human.mjs';

const out=process.env.CHARACTER_EVIDENCE,base=process.env.BASELINE_EVIDENCE,role=process.env.P0_ROLE;
if(!out||!base||!role)throw Error('Missing diagnostic environment');
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),'utf8'));
const write=(dir,name,value)=>writeFileSync(join(dir,name),typeof value==='string'?value:JSON.stringify(value));
const pre=read(out,'p0-pre-field-tunic.json');
const fresh=read(out,'p0-input-model.json');
const baseModel=read(base,'p0-model.json');
const model=structuredClone(baseModel);
const baseBuild=read(base,'p0-build.json');
const freshBuild=read(out,'p0-build.json');
const source=read(out,'morph/makehuman-base.json');
const archivedQA=read(base,'p0-surface-qa.json');
const assert=(v,m)=>{if(!v)throw Error(m)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const find=(m,n)=>{const p=m.parts.find(x=>x.name===n);assert(p,'Missing part '+n);return p};
assert(freshBuild.sourceSha256===baseBuild.sourceSha256,'Source artifact SHA mismatch');
assert(same(freshBuild.canonical,baseBuild.canonical),'CivilianP0 build canonical mismatch');
assert(fresh.parts.length===model.parts.length,'Part inventory mismatch');
for(let i=0;i<fresh.parts.length;i++){
 const a=fresh.parts[i],b=model.parts[i];assert(a.name===b.name,'Part order/name mismatch at '+i);
 for(const k of ['positions','indices','joints','weights','joints8','weights8'])assert(same(a[k],b[k]),'Fresh build differs from archived P0 model: '+a.name+'.'+k);
}
const tunic=find(model,'tunic'),freshTunic=find(fresh,'tunic'),belt=find(model,'waist belt');
const n=tunic.outerVertexCount;
assert(Number.isInteger(n)&&n===pre.outerVertexCount,'Pre-field outer vertex count mismatch');
for(const k of ['positions','indices','normals'])assert(same(tunic[k],pre[k]),'Pre-field geometry mismatch: '+k);
for(const k of ['positions','indices','normals'])assert(same(freshTunic[k],pre[k]),'Fresh pre-field geometry mismatch: '+k);
for(const k of ['joints','weights','joints8','weights8'])assert(Array.isArray(pre[k])&&pre[k].length===tunic[k].length,'Pre-field weight array mismatch: '+k);
const beltN=belt.outerVertexCount,bindings=belt.attachmentBindings;
assert(Number.isInteger(beltN)&&bindings?.length===beltN*2,'Missing stable waist belt bindings');
const bind=surfaceBinder(tunic),recomputed=[];
for(let i=0;i<beltN;i++){
 const b=bind(belt.positions.slice(i*3,i*3+3)),stored=bindings[i];
 assert(b.face===stored.face&&same(b.vertices,stored.vertices),'Host triangle correspondence changed at belt vertex '+i);
 assert(b.bary.every((v,k)=>Math.abs(v-stored.bary[k])<1e-10),'Host barycentric correspondence changed at belt vertex '+i);
 recomputed.push(b);
}
for(let i=0;i<beltN;i++)assert(same(bindings[i].vertices,bindings[i+beltN].vertices)&&same(bindings[i].bary,bindings[i+beltN].bary),'Waist belt lining binding pair mismatch '+i);
const protectedVertices=[...new Set(recomputed.flatMap(x=>x.vertices))].sort((a,b)=>a-b);
const protectedFaces=[...new Set(recomputed.map(x=>x.face))].sort((a,b)=>a-b);
assert(protectedVertices.length>0&&protectedVertices.every(i=>i>=0&&i<n),'Invalid protected host vertex set');
const protectedSet=new Set(protectedVertices);
function row(p,field,index,width){return p[field].slice(index*width,(index+1)*width)}
function replaceRow(dst,src,indexDst,indexSrc,width){const a=indexDst*width,b=indexSrc*width;dst.splice(a,width,...src.slice(b,b+width))}
for(const i of protectedVertices){
 for(const [j,w,width] of [['joints','weights',4],['joints8','weights8',8]]){
  assert(same(row(pre,j,i,width),row(pre,j,i+n,width))&&same(row(pre,w,i,width),row(pre,w,i+n,width)),'Original outer/lining weights differ at '+i);
  replaceRow(tunic[j],pre[j],i,i,width);replaceRow(tunic[w],pre[w],i,i,width);
  replaceRow(tunic[j],pre[j],i+n,i,width);replaceRow(tunic[w],pre[w],i+n,i,width);
 }
}
// Restore only host vertices actually used by waist-belt triangles.
let liningPairsPreserved=true,unprotectedMaxL1=0,protectedMaxSourceL1=0,protectedMeanSourceL1=0;
function rowMap(p,i){const m=new Map();for(let k=0;k<8;k++){const j=p.joints8[i*8+k],w=p.weights8[i*8+k];if(w>0)m.set(j,(m.get(j)||0)+w)}return m}
function l1(a,b){const keys=new Set([...a.keys(),...b.keys()]);let s=0;for(const k of keys)s+=Math.abs((a.get(k)||0)-(b.get(k)||0));return s}
for(let i=0;i<n;i++){
 if(!same(row(tunic,'joints',i,4),row(tunic,'joints',i+n,4))||!same(row(tunic,'weights',i,4),row(tunic,'weights',i+n,4))||!same(row(tunic,'joints8',i,8),row(tunic,'joints8',i+n,8))||!same(row(tunic,'weights8',i,8),row(tunic,'weights8',i+n,8)))liningPairsPreserved=false;
 if(!protectedSet.has(i))unprotectedMaxL1=Math.max(unprotectedMaxL1,l1(rowMap(tunic,i),rowMap(freshTunic,i)),l1(rowMap(tunic,i+n),rowMap(freshTunic,i+n)));
 else {const d=l1(rowMap(tunic,i),rowMap(pre,i));protectedMaxSourceL1=Math.max(protectedMaxSourceL1,d);protectedMeanSourceL1+=d;}
}
protectedMeanSourceL1/=protectedVertices.length;
assert(liningPairsPreserved,'Paired lining weights were not preserved');
assert(protectedMaxSourceL1<1e-12,'Protected weights do not match pre-field source');
assert(unprotectedMaxL1<1e-12,'Weights outside protected host set changed');
const beltPositions=belt.positions.slice(),beltIndices=belt.indices.slice(),beltBindingIds=bindings.map(b=>({face:b.face,vertices:b.vertices,bary:b.bary}));
const pouch=find(model,'belt pouch'),loop=find(model,'pouch belt loop');
const pouchSnapshot=Object.fromEntries(['positions','indices','joints','weights','joints8','weights8'].map(k=>[k,pouch[k].slice()]));
const loopSnapshot=Object.fromEntries(['positions','indices','joints','weights','joints8','weights8'].map(k=>[k,loop[k].slice()]));
bindTrim(belt,tunic);
assert(same(belt.positions,beltPositions)&&same(belt.indices,beltIndices),'bindTrim changed waist belt geometry');
assert(same(belt.attachmentBindings.map(b=>({face:b.face,vertices:b.vertices,bary:b.bary})),beltBindingIds),'bindTrim changed host triangle correspondence');
for(const [p,snap] of [[pouch,pouchSnapshot],[loop,loopSnapshot]])for(const k of Object.keys(snap))assert(same(p[k],snap[k]),'Pouch/loop changed unexpectedly: '+p.name+'.'+k);
for(let i=0;i<model.parts.length;i++){
 const a=model.parts[i],b=baseModel.parts[i];
 assert(a.name===b.name&&same(a.positions,b.positions)&&same(a.indices,b.indices)&&same(a.normals,b.normals),'Geometry/topology changed: '+a.name);
}
function distribution(p,ids){
 const sums=new Map();for(const i of ids)for(let k=0;k<8;k++){const j=p.joints8[i*8+k],w=p.weights8[i*8+k];if(w>0)sums.set(j,(sums.get(j)||0)+w)}
 return [...sums].map(([id,total])=>({joint:model.joints[id]?.name??String(id),jointId:id,meanWeight:total/ids.length})).sort((a,b)=>b.meanWeight-a.meanWeight);
}
function meanL1(a,b,ids){let sum=0,max=0;for(const i of ids){const d=l1(rowMap(a,i),rowMap(b,i));sum+=d;max=Math.max(max,d)}return {mean:sum/ids.length,max}}
const sourceDistribution=distribution(pre,protectedVertices),smoothedDistribution=distribution(freshTunic,protectedVertices),candidateDistribution=distribution(tunic,protectedVertices);
const sourceVsSmoothed=meanL1(pre,freshTunic,protectedVertices),candidateVsSource=meanL1(tunic,pre,protectedVertices);
const candidateVsSmoothed=meanL1(tunic,freshTunic,protectedVertices);

const phases=[];for(let i=0;i<=8;i++)phases.push({action:'idle',phase:i/8});
for(let i=0;i<=48;i++)phases.push({action:'walk',phase:i/48});
for(let i=0;i<8;i++)phases.push({action:'walk',phase:(6*i+.5)/48});
const uniquePhases=[...new Map(phases.map(x=>[x.action+':'+x.phase,x])).values()];
const tri=p=>Array.from({length:p.indices.length/3},(_,i)=>p.indices.slice(i*3,i*3+3));
const pts=p=>Array.from({length:p.positions.length/3},(_,i)=>p.positions.slice(i*3,i*3+3));
function evaluation(model){
 const frames=[];
 for(const {action,phase} of uniquePhases){const world=pose(model,action,phase);frames.push({action,phase,anatomy:deform(source,source.parts[0],world),parts:model.parts.map(p=>({name:p.name,layer:p.layer??0,positions:deform(model,p,world),faces:tri(p)}))})}
 frames.push({action:'rest',phase:0,anatomy:pts(source.parts[0]),parts:model.parts.map(p=>({name:p.name,layer:p.layer??0,positions:pts(p),faces:tri(p)}))});
 frames.sort((a,b)=>a.action.localeCompare(b.action)||a.phase-b.phase);
 return {sourceFaces:tri(source.parts[0]),frames,restParts:model.parts.map(p=>({name:p.name,positions:pts(p),faces:tri(p),attachmentBindings:p.attachmentBindings??null,outerVertexCount:p.outerVertexCount??null,weights:p.attachment||p.attachmentSpec||/buckle|clasp|welt/.test(p.name)?pts(p).map((_,i)=>weights(p,i)):null,attachment:p.attachment??null,attachmentSpec:p.attachmentSpec??(/neck binding|waist belt|welt/.test(p.name)?{type:'skinned-trim',host:p.name.includes('welt')?p.name.replace(' welt',''):'tunic'}:/pouch/.test(p.name)?{type:'fitted-interface',host:p.name==='belt pouch'?'pouch belt loop':'waist belt'}:null)}))};
}
write(base,'p0-evaluated.json',evaluation(baseModel));
write(out,'p0-model.json',model);
write(out,'p0-evaluated.json',evaluation(model));

function localStretch(m,facesByPart){
 const wanted=['tunic','waist belt','pouch belt loop','belt pouch'],results={};
 const partByName=Object.fromEntries(m.parts.map(p=>[p.name,p]));
 const edgeSets={};
 for(const name of wanted){const p=partByName[name];assert(p,'Missing local stretch part '+name);const faces=facesByPart[name]??new Set(Array.from({length:p.indices.length/3},(_,i)=>i)),edges=new Map();for(const fi of faces){const f=p.indices.slice(fi*3,fi*3+3);for(let k=0;k<3;k++){const a=f[k],b=f[(k+1)%3],key=a<b?a+':'+b:b+':'+a;if(!edges.has(key))edges.set(key,a<b?[a,b]:[b,a])}}edgeSets[name]=[...edges.values()];}
 for(const name of wanted)results[name]=[];
 const states=[{action:'rest',phase:0},...uniquePhases];
 for(const state of states){const world=state.action==='rest'?null:pose(m,state.action,state.phase);for(const name of wanted){const p=partByName[name],v=state.action==='rest'?pts(p):deform(m,p,world),edges=edgeSets[name],ratios=[],collapsed=[];for(const [a,b] of edges){const rest=Math.hypot(...p.positions.slice(a*3,a*3+3).map((x,k)=>x-p.positions[b*3+k]));if(rest<=1e-6)continue;const posed=Math.hypot(...v[a].map((x,k)=>x-v[b][k])),ratio=posed/rest;ratios.push(ratio);if(ratio<.1)collapsed.push([a,b])}ratios.sort((a,b)=>a-b);results[name].push({action:state.action,phase:state.phase,max:ratios.at(-1)??1,p95:ratios[Math.floor((ratios.length-1)*.95)]??1,collapsedEdges:collapsed,edgeCount:ratios.length});}}
 return results;
}
const facesByPart={tunic:new Set(protectedFaces)};
const baselineStretch=localStretch(baseModel,facesByPart),candidateStretch=localStretch(model,facesByPart);
const stretchComparison={};for(const name of Object.keys(candidateStretch)){
 const b=baselineStretch[name],c=candidateStretch[name];let maxIncrease=0,p95Increase=0,newCollapsed=[];
 for(let i=0;i<c.length;i++){maxIncrease=Math.max(maxIncrease,c[i].max-b[i].max);p95Increase=Math.max(p95Increase,c[i].p95-b[i].p95);const old=new Set(b[i].collapsedEdges.map(x=>x.join(':')));for(const e of c[i].collapsedEdges)if(!old.has(e.join(':')))newCollapsed.push({action:c[i].action,phase:c[i].phase,edge:e});}
 stretchComparison[name]={baselineMax:Math.max(...b.map(x=>x.max)),candidateMax:Math.max(...c.map(x=>x.max)),baselineP95Max:Math.max(...b.map(x=>x.p95)),candidateP95Max:Math.max(...c.map(x=>x.p95)),maxIncrease,p95Increase,newCollapsedEdges:newCollapsed,baselineCollapsedCount:b.reduce((s,x)=>s+x.collapsedEdges.length,0),candidateCollapsedCount:c.reduce((s,x)=>s+x.collapsedEdges.length,0)};
}
const report={role,diagnosticCommitSha:process.env.GITHUB_SHA??null,productionSourceSha:process.env.P0_SOURCE_SHA??null,sourceArtifactSha256:freshBuild.sourceSha256,buildCanonical:freshBuild.canonical,preField:{outerVertexCount:n,vertexCount:n*2},binding:{waistBeltOuterVertices:beltN,totalBindings:bindings.length,uniqueHostVertices:protectedVertices.length,uniqueHostTriangles:protectedFaces.length,protectedVertices,protectedFaces},weights:{sourceDistribution,smoothedDistribution,candidateDistribution,sourceVsSmoothed,candidateVsSource,candidateVsSmoothed,unprotectedMaxL1,protectedMaxSourceL1,protectedMeanSourceL1,liningPairsPreserved},preservation:{geometryUnchanged:true,topologyUnchanged:true,pouchUnchanged:true,pouchLoopUnchanged:true,waistBeltGeometryUnchanged:true,beltTriangleBindingsUnchanged:true,protectedWeightsExactlyRestored:protectedMaxSourceL1<1e-12,unprotectedWeightsUnchanged:unprotectedMaxL1<1e-12},localStretch:stretchComparison,archivedBaselineAudit:{clothingGate:archivedQA.clothingGate,attachmentGate:archivedQA.attachmentGate,attachments:archivedQA.attachments.filter(x=>['waist belt','pouch belt loop','belt pouch'].includes(x.part))}};
write(out,'weight-preservation-report.json',report);
console.log(JSON.stringify({role,protectedVertices:protectedVertices.length,protectedFaces:protectedFaces.length,sourceDistribution,smoothedDistribution,localStretch:stretchComparison},null,2));