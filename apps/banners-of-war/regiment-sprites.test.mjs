import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {E} from './engine.js';
import {regimentSpriteAtlas} from './regiment-sprite-atlas.js';
import {artIntent,artFrame,createRegimentSprites,DETAIL_ZOOM} from './regiment-sprites.js';

test('every standard roster role has authored neutral/walk assets, linked to immutable originals',()=>{
 const root=new URL('./assets/regiment-sprites/',import.meta.url);
 const metadata=JSON.parse(readFileSync(new URL('atlas.json',root)));
 assert.match(metadata.editableSourceRef,/^[\da-f]{8,40}$/);
 let bytes=0;
 for(const type of Object.keys(E.types))for(const key of type==='militia'?['militia-fork','militia-axe']:[type]){
  const clips=regimentSpriteAtlas[key];assert.ok(clips?.idle&&clips?.walk,key);
  for(const [mode,[file,n,columns,px,x,y,fps,span]] of Object.entries(clips)){
   const url=new URL(file,root);assert.ok(existsSync(url));const payload=readFileSync(url);bytes+=payload.length;
   const c=metadata.roles[key][mode];
   assert.equal(createHash('sha256').update(payload).digest('hex'),c.sha256);
   assert.match(c.sourceSHA256,/^[\da-f]{64}$/);
   assert.equal(payload.subarray(8,12).toString(),'WEBP');
   assert.ok(n>=1&&columns<=n&&px===96&&[x,y].every(v=>v>=0&&v<=px)&&fps>=24&&span>0);
  }
 }
 assert.ok(bytes<850_000,bytes);
});
test('motion state cannot invent contact, attack, casualty or a shot',()=>{
 const u={id:2,type:'archer',v:1.3,form:'line',order:{kind:'shoot'},contact:5},t=E.types.archer;
 assert.equal(artIntent(u,t,{replay:false,at:6}),'idle');
 assert.equal(artIntent(u,t,{replay:true,at:6}),'walk');
 assert.equal(artIntent(u,t,{replay:true,at:6,shot:{id:3,time:5.75}}),'walk');
 assert.equal(artIntent(u,t,{replay:true,at:6,shot:{id:2,time:6.25}}),'walk');
 assert.equal(artIntent(u,t,{replay:true,at:6,shot:{id:2,time:5.75}}),'release');
 assert.equal(artIntent({...u,v:0,type:'spear',form:'shield'},E.types.spear,{replay:true,at:6}),'brace');
 const pose=artFrame('release',15,6.25,24,1,12,6);
 assert.equal(pose,6);
 assert.equal(artFrame('release',15,6.25,24,1,12,6),pose);
});
test('asset loading is lazy, malformed or missing images use the old renderer and valid render frames never alter state',()=>{
 const created=[];let wakes=0;
 const m=createRegimentSprites({wake:()=>wakes++,makeImage:()=>{let i={};created.push(i);return i}});
 const s=E.create('sprite-test',['archer'],['spear']),u=s.units[0];
 const start=JSON.stringify(s), t=E.types.archer;
 m.begin(s,false,false);
 assert.equal(m.regiment(u,t,DETAIL_ZOOM-.05,false),null);
 assert.equal(m.regiment({...u,profile:'shortBow'},t,DETAIL_ZOOM,false),null);
 assert.equal(created.length,0);
 assert.equal(m.regiment(u,t,DETAIL_ZOOM,false),null);
 assert.equal(created.length,1);
 const [img]=created;assert.match(img.src,/archer-idle\.webp$/);
 img.naturalWidth=1;img.naturalHeight=1;img.onload();
 assert.equal(m.regiment(u,t,DETAIL_ZOOM,false),null);
 img.naturalWidth=768;img.naturalHeight=288;img.onload();
 const draw=m.regiment(u,t,DETAIL_ZOOM,false),calls=[];
 assert.ok(draw({fillRect(){},drawImage(...args){calls.push(args)}},0,0,0));
 assert.equal(wakes,1);assert.equal(calls.length,1);
 assert.equal(JSON.stringify(s),start);
 m.begin({time:2,shots:[]},true,true,[{id:u.id,time:2},{id:u.id,time:2.25}]);
 assert.ok(m.regiment(u,t,DETAIL_ZOOM,false));assert.match(created.at(-1).src,/archer-release\.webp$/);
});
