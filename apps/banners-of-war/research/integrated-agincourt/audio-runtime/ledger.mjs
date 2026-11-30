// Single-authority, durable, bounded replay window. A restored game save must never
// overwrite this independent monotonic journal. Actor generations and sequence IDs
// originate from the caller's authoritative event stream, not wall-clock time.
const W=128n,MASK=(1n<<W)-1n;
const integer=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const name=x=>typeof x==='string'&&/^[a-zA-Z0-9:_-]{1,64}$/.test(x);
export class EventLedger{
 constructor({read,write,maxActors=64}){
  if(typeof read!=='function'||typeof write!=='function'||!integer(maxActors,1)||maxActors>256)throw Error('ledger config');
  this.read=read;this.write=write;this.maxActors=maxActors;this.state=null;
  this.refresh();
 }
 refresh(){
  const raw=this.read();const s=raw===null?{version:1,nextGeneration:1,actors:{}}:JSON.parse(raw);
  if(s.version!==1||!integer(s.nextGeneration,1)||!s.actors||Array.isArray(s.actors)||Object.keys(s.actors).length>this.maxActors)throw Error('Invalid ledger');
  const generations=new Set();
  for(const [id,a] of Object.entries(s.actors)){
   if(!name(id)||!integer(a.generation,1)||a.generation>=s.nextGeneration||generations.has(a.generation)||!integer(a.high)||typeof a.bits!=='string'||!/^[0-9a-f]{1,32}$/.test(a.bits)||BigInt('0x'+a.bits)>MASK||(a.high===0?a.bits!=='0':(BigInt('0x'+a.bits)&1n)===0n))throw Error('Invalid actor journal');
   generations.add(a.generation);
  }
  if(this.state&&s.nextGeneration<this.state.nextGeneration)throw Error('Ledger rollback');
  this.state=s;return s;
 }
 commit(s){this.write(JSON.stringify(s));this.state=s}
 spawn(id){
  if(!name(id)||['__proto__','constructor','prototype'].includes(id))throw Error('Invalid actor');
  const s=this.refresh();if(Object.hasOwn(s.actors,id))throw Error('Actor already alive');
  if(Object.keys(s.actors).length>=this.maxActors||s.nextGeneration>=Number.MAX_SAFE_INTEGER)throw Error('Actor capacity');
  const generation=s.nextGeneration++;
  s.actors[id]={generation,high:0,bits:'0'};this.commit(s);return generation;
 }
 retire(id,generation){
  const s=this.refresh();if(!Object.hasOwn(s.actors,id)||s.actors[id].generation!==generation)return false;
  delete s.actors[id];this.commit(s);return true;
 }
 live(id,generation){const s=this.refresh();return Object.hasOwn(s.actors,id)&&s.actors[id].generation===generation}
 claim({actor,generation,sequence}){
  if(!name(actor)||!integer(generation,1)||!integer(sequence,1))throw Error('Invalid event identity');
  const s=this.refresh(),a=Object.hasOwn(s.actors,actor)?s.actors[actor]:null;
  if(!a||a.generation!==generation)return 'stale-generation';
  let bits=BigInt('0x'+a.bits);
  if(sequence<=a.high){
   const delta=BigInt(a.high-sequence);if(delta>=W)return 'expired';
   const bit=1n<<delta;if(bits&bit)return 'duplicate';bits|=bit;
  }else{
   const delta=BigInt(sequence-a.high);bits=delta>=W?1n:((bits<<delta)|1n)&MASK;a.high=sequence;
  }
  a.bits=bits.toString(16);this.commit(s);return 'claimed';
 }
 get stats(){const s=this.refresh();return {actors:Object.keys(s.actors).length,window:Number(W),retainedBits:Object.values(s.actors).reduce((n,a)=>n+BigInt('0x'+a.bits).toString(2).replaceAll('0','').length,0),bytes:new TextEncoder().encode(JSON.stringify(s)).length,nextGeneration:s.nextGeneration}}
}
export const eventKey=e=>JSON.stringify([e.actor,e.generation,e.sequence]);
