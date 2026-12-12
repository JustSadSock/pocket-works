import assert from 'node:assert/strict';
import {planUrbanTown,planUrbanFields} from './atlas-urban-layout.mjs';
import {culturalParcels,culturalRoad,woodlandDensity,woodlandPoint,wallCrossings,bridgeDeck} from './atlas-cultural-landscape.mjs';
const env={width:32,dry:(x,y)=>x>=0&&x<12.3&&y>=0&&y<32,water:(x,y)=>x>=12.3&&x<32&&y>=0&&y<32,eligible:(x,y)=>x>=0&&x<32&&y>=0&&y<32,road:(x,y)=>x===10&&y===10,grade:()=>.01,occupied:()=>false,permitted:()=>true};
const city={id:0,i:330,pop:944,capital:true,fort:0,port:0,build:[1,1,0,0]},village={...city,capital:false,pop:220,specialization:'farming'};
for(const c of [city,village]){const base=planUrbanTown(c,env);for(const candidate of ['compact','cultural']){const p=planUrbanTown(c,env,{candidate});assert.equal(p.buildings.length,p.target);assert.ok(p.streets.length<base.streets.length);assert.equal(p.walls.length,0);assert.equal(p.piers.length,0);assert.deepEqual(p,planUrbanTown(c,env,{candidate}));for(let i=0;i<p.buildings.length;i++)for(const b of p.buildings.slice(i+1)){const a=p.buildings[i];assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r);}}}
const parcels=culturalParcels(329,env,.8,0,{adjacent:(x,y)=>x===10&&y===10});assert.ok(parcels.length>=2&&parcels.every(p=>p.axis==='east-west'));assert.ok(parcels.reduce((s,p)=>s+p.area,0)>.5);assert.equal(culturalParcels(329,env,.8,3).length,0);assert.equal(culturalParcels(329,{...env,eligible:()=>false},.8,0).length,0);assert.equal(culturalParcels(329,env,0,0).length,0);
const points=[[1,1],[1.5,1],[2,1]],curve=culturalRoad(points,env,12);assert.deepEqual(curve[0],points[0]);assert.deepEqual(curve.at(-1),points.at(-1));assert.deepEqual(culturalRoad(points,{...env,dry:(x,y)=>y===1},12),points);

for(let y=-5;y<6;y++)for(let x=-5;x<6;x++){const p=woodlandPoint(x,y);assert.deepEqual(p,woodlandPoint(x,y));assert.ok(p.x>x*.255&&p.x<(x+1)*.255&&p.y>y*.255&&p.y<(y+1)*.255&&p.variant>=0&&p.variant<12);assert.equal(woodlandDensity(x,y,0,.2),0);assert.equal(woodlandDensity(x,y,.9,1),0);assert.ok(Math.abs(woodlandDensity(x-.0001,y,.8,.2)-woodlandDensity(x+.0001,y,.8,.2))<.005);}
assert.deepEqual(wallCrossings([0,0],[1,0],[[[.2,-1],[.2,1]],[[.8,-1],[.8,1]],[[.2,-1],[.2,1]],[[.4,1],[.4,2]]]),[.2,.8]);

const span=bridgeDeck([2,3],[3,4]);assert.ok(span.sections[3].z>0);assert.deepEqual(span.sections[0].center,[2,3]);assert.deepEqual(span.sections.at(-1).center,[3,4]);assert.ok(Math.abs(span.sections.at(-1).z)<1e-12);assert.ok(span.sections.every(q=>Math.abs(Math.hypot(q.left[0]-q.right[0],q.left[1]-q.right[1])-.068)<1e-12));assert.equal(bridgeDeck([0,0],[0,0]),null);
