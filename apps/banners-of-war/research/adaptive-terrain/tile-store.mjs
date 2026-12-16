// Shared across workers. Every record is at most three 520x520 RGBA planes.
// A FIFO bound holds even with concurrent writers (one readwrite transaction).
const VERSION='atlas-raster-v1',SLOTS=64;
let opening;
function database(){
 return opening??=new Promise(resolve=>{
  const r=indexedDB.open('banners-of-war-map-textures',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('tiles',{autoIncrement:true}).createIndex('key','key',{unique:true});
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
   const q=db.transaction('tiles').objectStore('tiles').index('key').get(key);
   q.onsuccess=()=>resolve(q.result?.value);q.onerror=()=>resolve();
  });
 }catch{}
}
export async function saveTile(key,value){
 if(!key)return;
 try{
  const db=await database();if(!db)return;
  const tx=db.transaction('tiles','readwrite'),store=tx.objectStore('tiles');
  const insert=store.add({key,value});
  insert.onsuccess=()=>{if(insert.result>SLOTS)store.delete(IDBKeyRange.upperBound(insert.result-SLOTS))};
  tx.onabort=e=>e.preventDefault();
  tx.onerror=e=>e.stopPropagation();
 }catch{}
}
