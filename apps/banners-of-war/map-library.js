import {prepareFreshTerrain} from "./fresh-terrain.js";
import {ALDER_SEED,applyApprovedAlder} from './approved-alder.js';
import {E} from './engine.js';

export const mapPresets=Object.freeze([
  {key:'alder',name:'Ольховая долина',kind:'valley',seed:ALDER_SEED},
  {key:'marsh',name:'Камышовая низина',kind:'marsh',seed:'atlas1-marsh-2'},
  {key:'meadow',name:'Клеверные поля',kind:'dry-plain',seed:'atlas1-ajw485jrx'},
  {key:'gate',name:'Ветровой перевал',kind:'dry-ridge',seed:'atlas1-k6z3ae6zf'},
  {key:'forest',name:'Еловая межа',kind:'forest',seed:'atlas1-forest-18'},
  {key:'river',name:'Меловой берег',kind:'ridge',seed:'atlas1-ridge-2'},
].map(Object.freeze));
const riverKinds=['plain','valley','ridge','marsh'];
const allKinds=[...riverKinds,'dry-plain','dry-ridge','forest'];
const widths={close:1000,field:1200,wide:1400};
const alphabet='abcdefghijkmnpqrstuvwxyz23456789';

export function kindsForObjective(objective){return (objective==='crossing'?riverKinds:allKinds).slice();}

// Audit terrain from the actual engine, not just from the preset label.
// Connectivity matters more than whether the map is mirror-symmetric.
export function boardCheck(F,terrain,{balanced=true}={}){
  const width=F.W,height=F.H,step=20,cols=width/step+1,rows=height/step+1;
  const dry=new Uint8Array(rows*cols),zones=[{total:0,open:0,wood:0},{total:0,open:0,wood:0}];
  for(let y=0,i=0;y<=height;y+=step)for(let x=0;x<=width;x+=step,i++){
    const q=F.sample(terrain,x,y);dry[i]=+(!q.water&&q.move>=.37);
    if(y>=220&&y<=680&&(x>=width*.16&&x<=width*.34||x>=width*.66&&x<=width*.84)){
      const z=zones[+(x>width/2)];z.total++;z.wood+=+!!q.wood;z.open+=+(!q.water&&!q.wood);
    }
  }
  const v=new Uint8Array(dry.length),queue=[];
  for(let r=0;r<rows;r++){const k=r*cols+Math.round(width*.25/step);if(dry[k]){v[k]=1;queue.push(k);}}
  let connected=false;
  for(let i=0;i<queue.length;i++){
    const k=queue[i],c=k%cols,r=Math.floor(k/cols);
    if(c>=Math.round(width*.75/step)){connected=true;break;}
    for(const [x,y] of [[c-1,r],[c+1,r],[c,r-1],[c,r+1]]){
      if(x<0||x>=cols||y<0||y>=rows)continue;
      const j=y*cols+x;if(!v[j]&&dry[j]){v[j]=1;queue.push(j);}
    }
  }
  const open=zones.map(z=>z.open/z.total),difference=Math.abs(open[0]-open[1]);
  const hasRiver=terrain.hasRiver!==false, ford=!hasRiver||!F.sample(terrain,F.riverX(terrain,terrain.ford),terrain.ford).water;
  return {valid:connected&&ford&&(!balanced||(open.every(f=>f>=.26)&&difference<=.23)),connected,ford,hasRiver,open,difference};
}
export function checkMap(seed,kind,front='field',opts){
  const F=E.forMap(widths[front]??widths.field,900);
  const state=F.create(seed,['sword'],['sword'],'adaptive',kind);
  if(!applyApprovedAlder(state,{campaign:false}))prepareFreshTerrain(state,F,{landscape:kind,seed},boardCheck);
  return boardCheck(F,state.terrain,opts);
}

export function drawRandomMap({objective='battle',front='field',entropy=n=>crypto.getRandomValues(new Uint8Array(n))}={}){
  const kinds=kindsForObjective(objective);
  for(let attempts=1;attempts<=18;attempts++){
    const b=entropy(14);if(b.length!==14)throw Error('Недостаточно данных для генерации');
    const ceiling=256-256%kinds.length;if(b[0]>=ceiling)continue;
    const kind=kinds[b[0]%kinds.length],seed='atlas1-'+Array.from(b.slice(1),v=>alphabet[v&31]).join('');
    const QA=checkMap(seed,kind,front);
    if(QA.valid)return {kind,seed,front,attempts,QA};
  }
  return null;
}
