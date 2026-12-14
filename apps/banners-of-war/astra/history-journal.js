// Full-fidelity Astra history. IndexedDB publishes a whole timeline atomically;
// a failed quota transaction leaves the last committed battle and forks intact.
export const JOURNAL_NAME = 'pocket-works:banners-of-war:astra-history';
export const JOURNAL_STORE = 'battle';
export function createHistoryJournal(indexedDB){
 let dbPromise=null,serial=Promise.resolve();
 function database(){
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
   const request=indexedDB.open(JOURNAL_NAME,1);
   request.onupgradeneeded=()=>request.result.createObjectStore(JOURNAL_STORE);
   request.onsuccess=()=>{
    const db=request.result;
    db.onversionchange=()=>{db.close();dbPromise=null};
    resolve(db);
   };
   request.onerror=()=>reject(request.error);
   request.onblocked=()=>reject(new Error('Battle journal unavailable'));
  }).catch(error=>{dbPromise=null;throw error});
  return dbPromise;
 }
 async function operation(mode,act){
  const db=await database();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(JOURNAL_STORE,mode);
   tx.onabort=()=>reject(tx.error||new Error('Battle journal transaction aborted'));
   let request;
   try{request=act(tx.objectStore(JOURNAL_STORE))}catch(error){tx.abort();reject(error);return}
   tx.oncomplete=()=>resolve(request?.result??null);
  });
 }
 const write=(act)=>{
  const done=serial.then(()=>operation('readwrite',act));
  serial=done.catch(()=>{});
  return done;
 };
 const archiveKey=id=>'archive:'+id;
 return {
  readActive:()=>serial.then(()=>operation('readonly',s=>s.get('active'))),
  readArchive:id=>serial.then(()=>operation('readonly',s=>s.get(archiveKey(id)))),
  writeActive:value=>write(s=>s.put(value,'active')),
  writeArchive:(id,value)=>write(s=>s.put(value,archiveKey(id))),
  deleteArchive:id=>write(s=>s.delete(archiveKey(id))),
  clear:()=>write(s=>s.clear())
 };
}
