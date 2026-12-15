// Independent Genesis terrain preferences. Defaults exactly match R1.42.
export const IMAGE_OPTIONS=Object.freeze({original:'Оригинальное',economy:'Экономное · до 0,75×',balanced:'Среднее · до 1×',high:'Высокое · до 1,5×',ultra:'Ультра · до 2×'});
export const LAND_OPTIONS=Object.freeze({full:'Полная детализация Genesis',balanced:'Средняя · основные микродетали',economy:'Экономная · запечённый материал'});
export const DEFAULT_GENESIS_QUALITY=Object.freeze({image:'original',land:'full'});
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
export function normalizeGenesisQuality(value){return {image:own(IMAGE_OPTIONS,value?.image)?value.image:'original',land:own(LAND_OPTIONS,value?.land)?value.land:'full'};}
export function resolveGenesisQuality(value,legacy,dpr){
 const q=normalizeGenesisQuality(value),native=Number.isFinite(dpr)&&dpr>0?dpr:1;
 const caps={economy:.75,balanced:1,high:1.5,ultra:2};
 return {...q,dpr:q.image==='original'?(legacy==='low'?1:Math.min(1.5,native)):Math.min(caps[q.image],native),micro:q.land==='economy'?0:q.land==='balanced'?.5:1};
}
export function readGenesisQuality(storage,key){try{return normalizeGenesisQuality(JSON.parse(storage.getItem(key)));}catch{return normalizeGenesisQuality(null);}}
export function saveGenesisQuality(storage,key,value){const q=normalizeGenesisQuality(value);try{storage.setItem(key,JSON.stringify(q));}catch{}return q;}
