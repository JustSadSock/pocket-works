export const sizes=[4,5,6];
export function specimen(n,seed){let x=seed>>>0;return Array.from({length:n*n},()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Number(x/4294967296<.43)})}
export function projection(a,n,axis){const out=Array(axis<2?n:2*n-1).fill(0);a.forEach((v,i)=>{const r=Math.floor(i/n),c=i%n;out[axis===0?r:axis===1?c:axis===2?r+c:r-c+n-1]+=v===1?1:0});return out}
export function matches(a,b,n,axes){return axes.every(axis=>projection(a,n,axis).every((v,i)=>v===projection(b,n,axis)[i]))}
export function valid(s){return s&&sizes.includes(s.n)&&Number.isInteger(s.seed)&&Array.isArray(s.cells)&&s.cells.length===s.n*s.n&&s.cells.every(v=>[-1,0,1].includes(v))&&Array.isArray(s.axes)&&s.axes.every(v=>[0,1,2,3].includes(v))&&s.axes.length>=2&&s.axes.length<=4&&s.axes.every((v,i)=>v===i)}

export function lineStates(cells,target,n,axis){const want=projection(target,n,axis),have=projection(cells,n,axis),unknown=projection(cells.map(v=>Number(v===-1)),n,axis);return want.map((t,i)=>({want:t,have:have[i],unknown:unknown[i],ok:have[i]===t,conflict:have[i]>t||have[i]+unknown[i]<t}))}
export function grade(axes){return 5-axes.length}
