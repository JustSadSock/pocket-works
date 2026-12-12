export const equal=(a,b)=>a.length===b.length&&a.every((r,i)=>r.length===b[i].length&&r.every((x,j)=>x===b[i][j]));
const key=b=>b.map(r=>r.join('')).join('/');
export const holes=b=>b.flat().reduce((a,b)=>a+b,0);
export const lines=b=>['x','y'].flatMap(axis=>Array.from({length:(axis==='x'?b[0].length:b.length)-1},(_,i)=>({axis,at:i+1})));
// Smaller flap onto the larger. Equal sides fold left/top onto right/bottom.
export function fold(b,{axis,at}){
 const h=b.length,w=b[0].length,n=axis==='x'?w:h;
 if(!['x','y'].includes(axis)||!Number.isInteger(at)||at<1||at>=n)throw new RangeError('Invalid crease');
 const lead=at<=n-at,shift=lead?at:0,len=Math.max(at,n-at);
 const out=Array.from({length:axis==='y'?len:h},()=>Array(axis==='x'?len:w).fill(1));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const t=axis==='x'?x:y,moved=lead?t<at:t>=at,p=(moved?2*at-1-t:t)-shift;
   if(axis==='x')out[y][p]&=b[y][x];else out[p][x]&=b[y][x];
 }return out;
}
export function moves(b,depth){
 const root={board:b,path:[]},found=new Map([[key(b),root]]);let last=[root];
 for(let i=0;i<depth;i++){const batch=[];for(const node of last)for(const line of lines(node.board)){
   const board=fold(node.board,line),k=key(board);if(!found.has(k)){const step={board,path:[...node.path,line]};found.set(k,step);batch.push(step);}
 }last=batch;}return found;
}
function random(seed){let x=seed>>>0;return()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
const intro=[[1,0,1,0,1],[0,1,0,1,0],[1,1,0,1,1],[0,1,1,1,0],[1,0,0,0,1]];
export function challenge(index){
 if(!Number.isInteger(index)||index<0||index>999999)throw new RangeError('Invalid order');
 if(!index){const path=[{axis:'x',at:2}];return{board:intro.map(r=>r.slice()),target:fold(intro,path[0]),path,limit:1};}
 const pick=random((index+1)*397+701),limit=index<3?2:3;
 for(let tries=0;tries<160;tries++){
   const board=Array.from({length:5},()=>Array.from({length:5},()=>pick()<.66?1:0));
   const valid=[...moves(board,limit).values()].filter(s=>s.path.length===limit&&s.board.length>=2&&s.board[0].length>=2&&holes(s.board)>=2&&holes(s.board)<s.board.length*s.board[0].length&&s.path.some(k=>k.axis==='x')&&s.path.some(k=>k.axis==='y'));
   if(valid.length){const best=valid.filter(c=>c.path.every((s,i)=>!i||c.path[i-1].axis!==s.axis));const choices=best.length?best:valid,sel=choices[Math.floor(pick()*choices.length)];return{board,target:sel.board,path:sel.path,limit};}
 }
 throw new Error('No valid order generated');
}
export function rebuild(order,history){
 const item=challenge(order);if(!Array.isArray(history)||history.length>item.limit)throw new TypeError('Invalid history');
 let board=item.board;
 for(const line of history){if(equal(board,item.target))throw new Error('Already finished');board=fold(board,line);}
 return{board,item};
}
