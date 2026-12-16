// Shared across workers. Every record is at most three 520x520 RGBA planes.
// A FIFO bound holds even with concurrent writers (one readwrite transaction).
const VERSION='atlas-raster-v1';
// Keep initial field coverage even if a long pan churns the detailed tiles.
// Desktop can retain one full 4x field plus the initial 16x viewport.
const roomy=globalThis.navigator?.deviceMemory>=8;
const slots={overview:32,detail:roomy?112:40};
function region(key){return key.slice(key.lastIndexOf(':')+1).startsWith('2/')?'overview':'detail'}
let opening;
function database(){
 return opening??=new Promise(resolve=>{
  const r=indexedDB.open('banners-of-war-map-textures',2);
  r.onupgradeneeded=()=>{
   if(r.result.objectStoreNames.contains('tiles'))r.result.deleteObjectStore('tiles');
   for(const name of Object.keys(slots))r.result.createObjectStore(name,{autoIncrement:true}).createIndex('key','key',{unique:true});
  };
  r.onblocked=r.onerror=()=>resolve(null);
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();resolve(db)};
 }).catch(()=>null);
}
export async function sceneKey(scene){
 try{
  const bytes=new TextEncoder().encode(JSON.stringify(scene));
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return VERSION+':'+Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')+':';
 }catch{return null}
}
export async function readTile(key){
 if(!key)return;
 try{
  const db=await database();if(!db)return;
  return await new Promise(resolve=>{
   const name=region(key),q=db.transaction(name).objectStore(name).index('key').get(key);
   q.onsuccess=()=>resolve(q.result?.value);q.onerror=()=>resolve();
  });
 }catch{}
}
export async function saveTile(key,value){
 if(!key)return;
 try{
  const db=await database();if(!db)return;
  const name=region(key),limit=slots[name],tx=db.transaction(name,'readwrite'),store=tx.objectStore(name);
  const insert=store.add({key,value});
  insert.onsuccess=()=>{if(insert.result>limit)store.delete(IDBKeyRange.upperBound(insert.result-limit))};
  tx.onabort=e=>e.preventDefault();
  tx.onerror=e=>e.stopPropagation();
 }catch{}
}
