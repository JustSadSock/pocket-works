export const DIR = {N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
export const SIZE = 6;
export function spec(name,rows,par){
 const s=rows.join(''); return {name,par,rocks:[...s].flatMap((c,i)=>c==='#'?[i]:[]),goal:s.indexOf('G'),
 start:[s.indexOf('B'),...[...s].flatMap((c,i)=>c==='I'?[i]:[])]};
}
// Each floe moves in front-to-back order. The dock arrests only the boat.
export function drift(l,p,key){
 const [dx,dy]=DIR[key], step=dx+dy*SIZE, order=p.map((_,i)=>i);
 const rank=i=> (p[i]%SIZE)*dx + Math.floor(p[i]/SIZE)*dy;
 order.sort((a,b)=>rank(b)-rank(a));
 const occupied=new Set([...l.rocks,...p]), q=p.slice();
 for(const i of order){
  let n=p[i]; occupied.delete(n);
  while(true){
   if(i===0&&n===l.goal) break;
   const x=n%SIZE+dx,y=Math.floor(n/SIZE)+dy;
   if(x<0||x>=SIZE||y<0||y>=SIZE||occupied.has(n+step))break;
   n+=step;
  }
  q[i]=n; occupied.add(n);
 }
 return q;
}
export function solve(l,start=l.start){
 const hash=p=>p[0]+'|'+p.slice(1).sort((a,b)=>a-b).join(',');
 const q=[[start,'']], seen=new Set([hash(start)]);
 for(let i=0;i<q.length;i++){
  const [p,path]=q[i]; if(p[0]===l.goal)return path;
  for(const k of Object.keys(DIR)){
   const n=drift(l,p,k),h=hash(n); if(seen.has(h))continue;
   seen.add(h); q.push([n,path+k]);
  }
 }
 return null;
}

export const levels=[
 spec('Первый прилив', ['......','......','......','.....G','IB..##','......'],3),
 spec('Узкая заводь',  ['......','...#..','.....G','......','#B..I.','......'],5),
 spec('Каменный мол',  ['.I#I..','......','##...B','G.#..#','......','......'],7),
 spec('Разлом',        ['.I.I..','G#....','.#....','#....B','..#...','...#..'],9),
 spec('Последний створ',['I.....','...I..','..I..#','....#B','G..#..','.#....'],12)
];
export function valid(l,p){
 return Array.isArray(p)&&p.length===l.start.length&&new Set(p).size===p.length&&
 p.every(x=>Number.isInteger(x)&&x>=0&&x<SIZE*SIZE&&!l.rocks.includes(x));
}
