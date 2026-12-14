import {test} from 'node:test';
import assert from 'node:assert/strict';
import {E} from '../engine.js';
import {fixture} from './scenarios.mjs';
import {resolveAstra} from './resolve.js';
import {Grid} from './grid.js';
import {muster,TAU} from './state.js';
import {sense} from './contact.js';
import {LOOSE} from './herd.js';

test('a clear parallel lane stays open while a riderless horse blocks its own lane',()=>{
 const {before:s}=fixture('archers');
 const F=E.forState(s),b=muster(s,F),grid=new Grid(F,b,s.terrain);
 for(const key of ['support','avoidX','avoidY','free','traffic','veer','bypass'])b[key]=new Float32Array(b.count);
 const i=b.rider[0],j=b.rider[1],h=b.mount[j];
 b.hp.fill(0);b.hp[i]=b.hp[h]=1;b.mount[j]=0;
 b.mode[1]=LOOSE;b.owner[1]=-1;
 b.group[i].intent={};
 b.a[i]=b.a[h]=0;b.x[h]=b.x[i]+2.6;b.y[h]=b.y[i]+1.88;
 grid.build(true);sense(b,grid,i);
 assert.equal(b.traffic[i],0);assert.equal(b.bypass[i],0);
 b.y[h]=b.y[i]+.2;
 grid.build(true);sense(b,grid,i);
 assert.ok(b.bypass[i]&&b.traffic[i]>0);
 assert.equal(b.target[i],-1);
});

// Sample the recording, including changes of gait and mounted action
// packing. Only the initial engagement is relevant to blocked rear ranks.
for(const name of ['pikes','infantry'])test('rear files and pivot footwork against '+name,()=>{
 const {before,orders}=fixture(name);
 for(const u of fixture('swords').before.units){
  u.x=u.side?850:150;u.y=200;u.id++;
  before.units.push(u);orders[u.id]={kind:'hold',path:[]};
 }
 const {trace}=resolveAstra(before,orders);
 const {actors,data:d,horses:{count:n,data:h}}=trace;
 const stride=actors.length*5,seen=new Set(),mounted=new Uint16Array(n);
 const phase=j=>[2,3,5,9].includes(d[j+3])?(d[j+4]>>>8)/256:d[j+4]/65535;
 let contact=0,pivots=0,peak=0;
 const end=n+before.units[1].initial;
 for(let t=1;t<=300&&(!contact||t<contact+120);t++){
  const row=[];
  for(let i=0;i<n;i++){
   const j=t*stride+i*5;
   if((h[(t*n+i)*5+3]&8)||d[j+3]===6||d[j+3]===11){mounted[i]=0;continue}
   mounted[i]++;
   const dist=k=>Math.hypot(d[j]-d[k],d[j+1]-d[k+1])/20;
   if(!seen.has(i))for(let e=n;e<end;e++){
    const k=t*stride+e*5;
    if(d[k+3]!==6&&d[k+3]!==11&&dist(k)<=2){seen.add(i);contact||=t;break}
   }
   if(!contact||mounted[i]<5)continue;
   if(!seen.has(i)&&Math.cos(d[j+2]*TAU/65536)>.819152&&dist(j-4*stride)<=.32)row.push(d[j]/20);
   const start=j-8*stride;
   if(mounted[i]<9||dist(start)>=.6)continue;
   const turn=((d[j+2]-d[start+2]+32768)&65535)-32768;
   if(Math.abs(turn)<65536/12)continue;
   pivots++;
   let arc=0;
   for(let k=start+stride;k<=j;k+=stride){
    const delta=phase(k)-phase(k-stride);
    arc+=delta<-.5?delta+1:Math.max(0,delta);
   }
   assert.ok(arc>=.1,'stationary turn with frozen gait at '+t+' / '+i);
  }
  for(const x of row)peak=Math.max(peak,row.filter(k=>k>=x&&k-x<=1.5).length);
 }
 assert.ok(contact&&pivots>0);
 assert.ok(peak<4,'blocked line of '+peak+' riders');
});
