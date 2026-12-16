const forward=[[1,0],[0,1],[-1,0],[0,-1]];
const mirror=(d,v)=>v ? d^1 : 3-d;
const dir=([x,y],[a,b])=>a>x?0:b>y?1:a<x?2:3;
const make=(title,route,wrong,extra=[],marks=[])=>{
 const turns=route.slice(1,-1);
 const glass=turns.map(([x,y],i)=>{const d=dir(route[i],turns[i]), next=dir(turns[i],route[i+2]);return {x,y,aim:mirror(d,0)===next?0:1}});
 const nodes=[...glass,...extra.map(([x,y,aim])=>({x,y,aim}))];
 return {title,source:route[0][1],exit:route.at(-1)[1],nodes,marks,initial:nodes.map(({aim},i)=>aim^Number(wrong.includes(i)))};
};
export const plates=[
 make('Первый свет',[[-1,3],[2,3],[2,1],[6,1]],[0]),
 make('Обратный угол',[[-1,0],[1,0],[1,4],[4,4],[4,2],[6,2]],[0,2,3],[[2,0,0]]),
 make('У стекла',[[-1,4],[0,4],[0,1],[3,1],[3,5],[6,5]],[0,1,3],[[4,4,1],[1,2,0]],[[2,1],[3,3]]),
 make('Две диафрагмы',[[-1,2],[4,2],[4,0],[1,0],[1,5],[6,5]],[0,1,2,3],[[2,1,1],[5,2,0]],[[2,2],[1,1]]),
 make('Смена берега',[[-1,5],[2,5],[2,2],[0,2],[0,0],[4,0],[4,4],[6,4]],[0,2,3,4,5],[[1,1,0],[5,5,1]],[[2,4],[2,0],[4,3]]),
 make('Длинная экспозиция',[[-1,1],[4,1],[4,5],[1,5],[1,3],[5,3],[5,0],[6,0]],[0,1,2,3,4,5],[[2,0,1],[0,4,0],[3,2,0]],[[2,1],[4,2],[2,5],[3,3]]),
];
export function trace(plate,angles){
 let x=-1,y=plate.source,d=0; const path=[[x,y]],seen=new Set(),lit=new Set();
 while(true){
  const [dx,dy]=forward[d]; x+=dx;y+=dy; path.push([x,y]);
  if(x<0||y<0||x>5||y>5)return {path,lit,goal:x===6&&y===plate.exit,won:x===6&&y===plate.exit&&lit.size===plate.marks.length};
  const key=x+':'+y+':'+d;
  if(seen.has(key))return {path,lit,goal:false,won:false};
  seen.add(key);
  const f=plate.marks.findIndex(([a,b])=>x===a&&y===b);if(f>=0)lit.add(f);
  const m=plate.nodes.findIndex(n=>x===n.x&&y===n.y);if(m>=0)d=mirror(d,angles[m]);
 }
}
