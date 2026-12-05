export function combatStateMark(unit){
 if(unit.side!==0)return null;
 if(unit.rout)return 'rout';
 // Match the engine's disordered threshold. Withdrawal alone is not a rout.
 return unit.cohesion<35?'disrupted':null;
}

export function hasFriendlyCongestion(unit){
 return unit.side===0&&!unit.rout&&!unit.escaped&&unit.n>=1&&unit.delay==='crowding'&&
  ['move','run','advance','attack','charge','retreat','pursue','shoot'].includes(unit.order?.kind)&&!!unit.order.path?.length;
}

export function friendlyContactPartners(s,unit){
 const partners=new Set();
 if(!unit||!hasFriendlyCongestion(unit)||!Array.isArray(s.friendlyContactPairs))return partners;
 for(const pair of s.friendlyContactPairs){
  if(!Array.isArray(pair)||pair.length!==2)continue;
  const [a,b]=pair;
  if(a===b)continue;
  if(a===unit.id)partners.add(b);
  if(b===unit.id)partners.add(a);
 }
 return partners;
}

const appearance={
 crowding:{label:'Дружественный затор',ink:'#f3daaa',edge:'#b69761'},
 disrupted:{label:'Сбит строй',ink:'#ffcf91',edge:'#ce8d49'},
 rout:{label:'Бегство',ink:'#f3d9ca',edge:'#bd624f'}
};
const intersects=(a,b)=>a.x<b.x+b.w+2&&b.x<a.x+a.w+2&&a.y<b.y+b.h+2&&b.y<a.y+a.h+2;

function symbol(g,status,x,y){
 g.beginPath();
 if(status==='rout'){
  g.moveTo(x+2,y+1);g.lineTo(x+6,y+5);g.lineTo(x+2,y+9);
  g.moveTo(x-2,y+1);g.lineTo(x+2,y+5);g.lineTo(x-2,y+9);
 }else if(status==='crowding'){
  g.moveTo(x-1,y+2);g.lineTo(x-1,y+8);
  g.moveTo(x+5,y+2);g.lineTo(x+5,y+8);
 }else{
  g.moveTo(x-2,y+3);g.lineTo(x+1,y+3);
  g.moveTo(x+3,y+7);g.lineTo(x+6,y+7);
 }
 g.stroke();
}

export function drawFriendlyContact(g,flag){
 const x=flag.x+flag.w,y=flag.y+(flag.h-12)/2;
 g.fillStyle='#292421';g.fillRect(x,y,10,12);
 g.strokeStyle=appearance.crowding.ink;g.lineWidth=1.35;
 symbol(g,'crowding',x+3,y+1);
}

export function drawCombatStates(g,statuses,occupied,width,height){
 g.font='600 11px system-ui, sans-serif';
 g.textAlign='left';g.textBaseline='middle';
 for(const {flag,shield,status} of statuses){
  const {label,ink,edge}=appearance[status],w=Math.ceil(g.measureText(label).width)+23,h=17,y=flag.y+(flag.h-h)/2;
  const right=flag.x+flag.w+4,left=flag.x-w-4,below=flag.y+flag.h+4;
  const candidates=[{x:right,y,w,h},{x:left,y,w,h},
   {x:right,y:below,w,h,tether:true},{x:left,y:below,w,h,tether:true}];
  if(status==='crowding'){
   const center=flag.x+(flag.w-w)/2;
   candidates.push({x:center,y:flag.y-h-4,w,h},{x:center,y:below,w,h});
  }
  const labelBox=candidates.find(b=>b.x>=3&&b.y>=3&&b.x+b.w<=width-3&&b.y+b.h<=height-3&&!occupied.some(a=>intersects(a,b)));
  g.strokeStyle=ink;g.lineWidth=1.45;
  if(labelBox){
   occupied.push(labelBox);
   if(labelBox.tether){
    const rightSide=labelBox.x>flag.x,flagEdge=rightSide?flag.x+flag.w:flag.x;
    g.beginPath();g.moveTo(flagEdge,flag.y+flag.h-2);
    g.lineTo(rightSide?labelBox.x:labelBox.x+w,labelBox.y+2);g.stroke();
   }
   g.fillStyle='#292421';g.fillRect(labelBox.x,labelBox.y,w,h);
   g.fillStyle=edge;g.fillRect(labelBox.x,labelBox.y,2,h);
   symbol(g,status,labelBox.x+8,labelBox.y+3.5);
   g.fillStyle=ink;g.fillText(label,labelBox.x+17,labelBox.y+h/2);
  }else if(status!=='crowding'){
   // Keep the number readable when another banner leaves no room for a label.
   const x=flag.x+shield-3,y=Math.max(3,flag.y-6);
   g.fillStyle='#292421';g.fillRect(x-5,y,13,12);
   g.fillStyle=edge;g.fillRect(x-5,y,2,12);
   symbol(g,status,x,y+1);
  }
 }
}
