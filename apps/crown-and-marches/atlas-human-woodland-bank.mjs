// Immutable natural woodland candidates, independent of current obstacles.
// Access, cultivation and obstacle checks still execute every draw.
import {SemanticTownBank} from './atlas-human-town-bank.mjs';
import {woodlandPoint} from './atlas-cultural-landscape.mjs';
export function planWoodlandCell(i,env){
 const X=i%env.width,Y=Math.floor(i/env.width),trees=[];
 for(let iy=Math.floor(Y/.255);iy<=Math.ceil((Y+1)/.255);iy++)for(let ix=Math.floor(X/.255);ix<=Math.ceil((X+1)/.255);ix++){
  const q=woodlandPoint(ix,iy);
  if(env.cell(q.x,q.y)!==i||!env.permitted(q.x,q.y)||q.roll>=env.forestAt(q.x,q.y)||!env.dry(q.x,q.y,q.r+.016))continue;
  trees.push(q);
 }
 return trees;
}
export class WoodlandBank {
 constructor(limit=2048){this.bank=new SemanticTownBank(limit);}
 scope(opts){this.bank.scope({...opts,local:true});}
 get(cell,build,tracker){return this.bank.get(cell,build,tracker);}
 report(){return this.bank.report();}
}
