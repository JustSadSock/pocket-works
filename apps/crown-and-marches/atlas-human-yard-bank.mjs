// Ordered domestic-yard geometry. The accepted yards themselves are obstacles
// for later candidates, so preserve the entire ordered town-set plan.
import {SemanticTownBank} from './atlas-human-town-bank.mjs';
import {sampleLine} from './atlas-human-layout.mjs';
export class YardBank {
 constructor(limit=32){this.bank=new SemanticTownBank(limit);this.ids=new WeakMap();this.next=1;}
 scope(opts){this.bank.scope({...opts,local:true});}
 get(towns,build,tracker){
  const key=JSON.stringify(towns.map(t=>{if(!this.ids.has(t))this.ids.set(t,this.next++);return this.ids.get(t);}));
  return this.bank.get(key,build,tracker);
 }
 report(){return this.bank.report();}
}
export function planDomesticYards(towns,env,{buildingNear,streetNear,wallNear}){
 const yards=[];
 const yardNear=(x,y,r)=>yards.some(q=>Math.hypot(x-q.center[0],y-q.center[1])<q.radius+r);
 for(const t of towns)for(const b of t.buildings){
  if(!['house','timber','barn','shop'].includes(b.type))continue;
  const a=b.angle||0,co=Math.cos(a),si=Math.sin(a);
  for(const side of [-1,1]){
   const center=[b.x+si*side*(b.r+.075),b.y-co*side*(b.r+.075)],u=.065+Math.min(.045,b.r*.25),v=.047,at=(x,y)=>[center[0]+x*co-y*si,center[1]+x*si+y*co],p=[at(-u,-v),at(u,-v*.85),at(u*.88,v),at(-u*.91,v*.92)];
   const ok=(x,y)=>env.eligible(x,y)&&env.dry(x,y,.014)&&env.grade(x,y)<.24&&(!env.roadClear||env.roadClear(x,y,.03))&&!buildingNear(x,y,.012)&&!streetNear(x,y,.052)&&!wallNear(x,y,.035)&&!yardNear(x,y,.03);
   if(!ok(...center)||!p.every((q,k)=>sampleLine(q,p[(k+1)%p.length],ok,.025)))continue;
   yards.push({center,radius:Math.hypot(u,v),p,shop:b.type==='shop',rows:[-1,0,1].map(k=>[at(-u*.8,k*v*.55),at(u*.8,k*v*.55)])});break;
  }
 }
 return yards;
}
