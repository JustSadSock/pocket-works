import {create,step} from '../game.js'
export const keys='lrudaxLRUDAX'
export const commands=['left','right','up','down','act','alt']
function print(s) {
 const rows=s.map.map(row=>[...row]);
 for(const e of s.enemies) rows[e.y][e.x]=e.kind[0].toUpperCase();
 for(const h of s.houses) rows[h.y][h.x]=h.id?'%':'$';
 for(const [i,p] of s.players.entries())rows[p.y][p.x]=i+1;
 console.log(s.index+1,'0123456789ab',s.players.map(p=>p.house));
 rows.forEach((r,y)=>console.log('  '+y,r.join('')));
}
let n=Number(process.argv[2]);
let s=create(n-1);
print(s)
for(const c of process.argv[3]||'') {
 const k=keys.indexOf(c), t=step(s,+(k>5),commands[k%6]);
 if(s===t){console.log('blocked',c);break}
 s=t;
 if(process.argv[4]==='full')print(s);
}
if(process.argv[3]) print(s)
if(s.won)console.log('ok')
