// Optional offline route finder for designing and auditing the postal route.
// Replays use only the public interface. --star also visits each optional star.
// Usage: node tests/chart.mjs 1 96 --star
import {create,step} from '../game.js';
import {locations} from '../levels.js';
import {appendFileSync} from 'node:fs';
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const pos=p=>p.x+16*p.y;
const names=['left','right','up','down','act','alt'];
const keys='lrudaxLRUDAX';
const neighbors=[[1,0],[-1,0],[0,1],[0,-1]];
const bosses=['seal','bell','collector'];
const star=process.argv.includes('--star');

function hash(s) {
  let cycle=1;
  let key=s.map.join('');
  for(const p of s.players) key+=String.fromCharCode(pos(p)+256*(p.house+1)+1024*p.stuck);
  key+='/';
  for(const h of s.houses) key+=String.fromCharCode(pos(h)+h.id*256);
  key+='/';
  for(const e of s.enemies) {
    if(e.kind==='seal') cycle*=4;
    if(e.kind==='bell') cycle*=3;
    key+=String.fromCharCode(pos(e)+(e.dx+1)*256);
  }
  return key+'|'+s.lit.map(pos).sort().join(',')+':'+s.stitches+':'+String.fromCharCode(s.turn%cycle);
}

function heuristic(seed) {
  const dist=new Map();
  const marks=[];
  const mirrors=[];
  const exits=[];
  seed.map.forEach((row,y)=>[...row].forEach((c,x)=>{
    if ('AB'.includes(c)) exits['AB'.indexOf(c)]={x,y};
    if(c==='*'||(star&&c==='+')) marks.push({x,y,c});
    if('/\\'.includes(c)) mirrors.push({x,y});
  }));
  function travel(p,q) {
    if(!dist.has(pos(q))) {
      const d=Array(256).fill(50);
      d[pos(q)]=0;
      const queue=[q];
      for(const a of queue) {
        if(seed.lip){const [x,y,dx,dy]=seed.lip;
          if((a.x===x&&a.y===y)||(a.x===x+2*dx&&a.y===y+2*dy)){
            const b={x:2*(x+dx)-a.x,y:2*(y+dy)-a.y};
            if(d[pos(b)]===50){ d[pos(b)]=d[pos(a)]+1;queue.push(b) }
          }
        }
        for(const [dx,dy] of neighbors) {
          const b={x:a.x+dx,y:a.y+dy};
          if (' #L'.includes(seed.map[b.y]?.[b.x]??' ') || d[pos(b)]!==50) continue;
          d[pos(b)]=d[pos(a)]+1;
          queue.push(b);
        }
      }
      dist.set(pos(q),d);
    }
    return dist.get(pos(q))[pos(p)];
  }
  return s=>{
    const [a,b]=s.players;
    const da=travel(a,exits[0]), db=travel(b,exits[1]);
    const detour=q=>Math.min(travel(a,q)+travel(q,exits[0])-da, travel(b,q)+travel(q,exits[1])-db);
    let score=da+db;
    for(const p of s.players) if(p.stuck) score+=1+2*distance(a,b);
    for(const m of marks) if(s.map[m.y][m.x]===m.c) score+=3+.9*detour(m);
    for(const pad of s.pads) {
      const h=s.players.find(p=>p.house===pad.id);
      const off=s.houses.find(p=>p.id===pad.id);
      if(h) score+=3+travel(h,pad);
      else if(pos(off)!==pos(pad)) score+=4+travel(off,pad)+detour(off);
    }
    for(const o of s.buttons) {
      if(!s.houses.some(h=>pos(h)===pos(o))&&!s.players.some(p=>pos(p)===pos(o))) score+=2+detour(o)*.35;
    }
    const pair=(m,n)=>Math.min(travel(a,m)+travel(b,n),travel(a,n)+travel(b,m));
    if(s.lip){
      const [x,y,dx,dy]=s.lip;
      score+=18+1.5*pair({x,y},{x:x-dx,y:y-dy});
    }
    if(s.sluice)score+=18+1.5*pair(...s.buttons);
    if(s.stitches>0){
      const cracks=[];
      s.map.forEach((r,y)=>[...r].forEach((c,x)=>{ if(c==='!')cracks.push({x,y}); }));
      if(cracks.length<2*s.stitches)return 1000;
      score+=15*s.stitches+1.5*Math.min(...cracks.flatMap(p=>cracks.filter(q=>q!==p).map(q=>pair(p,q))));
    }
    if(s.lit.length<s.targets.length) {
      score+=18*(s.targets.length-s.lit.length);
      if(s.rays.length) {
        score-=15;
        score+=1.65*Math.min(...s.rays.flatMap(ray=>ray.source.map(source=>pair(ray,source))));
      } else {
        score+=Math.min(...mirrors.map(detour));
        for(const m of mirrors) if(s.beams.some(v=>pos(v)===pos(m))) score-=2;
      }
    }
    for(const e of s.enemies) if(bosses.includes(e.kind)) {
      score+=7+1.4*(travel(a,e)+travel(b,e));
      if(e.kind==='seal' && (a.house!==1 || b.house!==0)) score+=10+distance(a,b);
    }
    return score;
  };
}

export function solve(seed,maxNodes=22000,weight=3.5) {
  const seen=new Map([[hash(seed),0]]);
  const score=heuristic(seed);
  const buckets=[[seed,'']];
  let min=0;
  const open=[];
  let total=0;
  let best=99999, candidate='';
  while(true) {
    const [s,path]=buckets.pop();
    const wild=score(s);
    if(wild<best){best=wild;candidate=path}
    if(++total>maxNodes) break;
    for(let k=0;k<12;k++) {
      const t=step(s,Number(k>5),names[k%6]);
      if (t===s || t.players.every(p=>p.stuck)) continue;
      const route=path+keys[k];
      if(t.won) {
        if(!star || t.secret || !seed.map.some(r=>r.includes('+'))) return [route,total];
        continue;
      }
      const h=hash(t);
      if((seen.get(h)??Infinity)<=route.length) continue;
      seen.set(h,route.length);
      const f=Math.max(0,Math.round((route.length+weight*score(t))*4));
      min=Math.min(min,f);
      (open[f]??=[]).push([t,route]);
    }
    while(min<open.length && !open[min]?.length) min++;
    if(min>=open.length)break;
    buckets.push(open[min].pop());
  }
  return [null,total,candidate];
}

const start=Number(process.argv[2]??1)-1;
const end=Number(process.argv[3]??locations.length);
for(let i=start;i<end;i++) {
  if(process.env.SELECT && !process.env.SELECT.split(',').includes(String(i+1)))continue;
  let seed=create(i);
  const prefix=process.env.PREFIX||'';
  for(const c of prefix){const k=keys.indexOf(c), t=step(seed,+(k>5),names[k%6]); if(seed===t)throw Error('rejected '+c); seed=t}
  const [tail,n,near]=solve(seed,Number(process.env.NODES||22000),Number(process.env.WEIGHT||3.5));
  const path=tail&&prefix+tail;
  console.log(i+1,path?.length??'FAIL',n,path||near);
  if(path&&process.env.LEDGER) appendFileSync(process.env.LEDGER,(i+1)+' '+path+'\n');
}
