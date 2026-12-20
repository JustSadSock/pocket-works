export const defaults = Object.freeze({x:3,y:2,phase:40,decay:36,ink:0});
export const presets = Object.freeze([
  {name:'Крылья',x:3,y:2,phase:40,decay:36,ink:0},
  {name:'Лепестки',x:4,y:3,phase:25,decay:23,ink:1},
  {name:'Узел',x:5,y:4,phase:75,decay:20,ink:2},
  {name:'Вихрь',x:7,y:6,phase:60,decay:33,ink:0}
]);
export const inks=['#75e5be','#efad78','#c9c3ff'];
const range={x:[1,8],y:[1,8],phase:[0,180],decay:[12,70],ink:[0,2]};
export function settings(raw){
  return Object.fromEntries(Object.entries(range).map(([k,[a,b]])=>[k, Number.isInteger(raw?.[k]) && raw[k]>=a && raw[k]<=b ? raw[k] : defaults[k]]));
}
export function curve(raw,n=900){
  const {x,y,phase,decay}=settings(raw), p=phase*Math.PI/180;
  const count=Math.max(2,Math.min(1500,Number.isFinite(n)?Math.floor(n):900));
  return Array.from({length:count},(_,i)=>{
    const q=i/(count-1), t=q*16, a=Math.exp(-q*decay/38);
    const u=220+169*a*Math.cos(x*t+p);
    const v=220+169*a*Math.sin(y*t+.16*Math.sin(t*.33));
    return [Math.round(u*100)/100,Math.round(v*100)/100];
  });
}
export function path(points,n=points.length){
  return points.slice(0,n).map(([x,y],i)=>`${i?'L':'M'}${x},${y}`).join(' ');
}
export function engraving(raw){
  const s=settings(raw);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 440 440"><rect width="440" height="440" fill="#152a2a"/><circle cx="220" cy="220" r="196" fill="none" stroke="#526665"/><path d="${path(curve(s))}" fill="none" stroke="${inks[s.ink]}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
